import {useEffect, useRef, useState, useCallback} from 'react';
import {useAtom} from 'jotai';
import {useTranslation} from 'react-i18next';
import {themeAtom} from '../atoms/theme';
import {inventoryAtom, decrementShellCountAtom} from '../atoms/inventory';
import {Button} from '../components/Button';
import {InventoryButton} from '../components/InventoryButton';
import {InventoryModal} from '../components/InventoryModal';
import {AnimatePresence, motion} from 'framer-motion';
import {useProgressiveImage} from '../hooks/useProgressiveImage';
import type {InputReply, InputLikeBottle, WalkResult} from '../services/IServerService';
import {Modal} from '../components/Modal';
import services from '../services';
import styles from './LetterScreen.module.css';
import progressiveStyles from '../styles/progressive-image.module.css';
import letterBg from '../assets/letter-background.webp';
import letterPlaceholder from '../assets/letter-background-placeholder.webp';
import letterBgNight from '../assets/letter-background-night.webp';
import letterPlaceholderNight from '../assets/letter-background-night-placeholder.webp';
import mainBgMorning from '../assets/main-background-morning.webp';
import mainPlaceholderMorning from '../assets/main-background-morning-placeholder.webp';
import mainBgNight from '../assets/main-background-night.webp';
import mainPlaceholderNight from '../assets/main-background-night-placeholder.webp';
import shellIcon from '../assets/simple-shell-icon.webp';
import backpackIcon from '../assets/backpack-icon.webp';

interface LetterScreenProps {
    walkResult: WalkResult;
    onContinueWalking: () => void;
}

const REPLY_MIN_LENGTH = 3;

interface LetterContainerProps {
    currentMessage: {
        content: string;
        likes: number;
        isMainMessage: boolean;
        id: number;
    };
    pendingLikes: Map<string, number>;
    localShellCount: React.MutableRefObject<number>;
    handleLikeClick: (messageId?: number, replyId?: number) => void;
    handleCancelLikes: (messageId?: number, replyId?: number) => void;
    isComposerOpen: boolean;
    backgroundImage: string;
    blur: boolean;
}

interface FloatingMenuProps {
    inventory: { shell: number };
    onInventoryOpen: () => void;
}

interface LetterScreenHeaderProps {
    t: (key: string) => string;
}

function LetterContainer({
    currentMessage,
    pendingLikes,
    localShellCount,
    handleLikeClick,
    handleCancelLikes,
    isComposerOpen,
    backgroundImage,
    blur
}: LetterContainerProps) {
    return (
        <motion.div
            className={`${styles.letterContainer} ${
                blur ? progressiveStyles.blur : progressiveStyles.loaded
            }`}
            style={{backgroundImage: `url(${backgroundImage})`}}
            initial={{y: 20, opacity: 0, scale: 0.95}}
            animate={{y: 0, opacity: 1, scale: 1}}
            transition={{delay: 0.4, duration: 0.6}}
        >
            <div className={`${styles.letter} ${isComposerOpen ? styles.letterTopAligned : ''}`}>
                <div className={styles.letterContent}>
                    {currentMessage.content}
                </div>
                <div className={styles.likesSection}>
                    <LikesCluster
                        likes={currentMessage.likes}
                        pendingLikes={
                            currentMessage.isMainMessage
                                ? pendingLikes.get(`message-${currentMessage.id}`) || 0
                                : pendingLikes.get(`reply-${currentMessage.id}`) || 0
                        }
                        canLike={localShellCount.current > 0}
                        onLike={() => handleLikeClick(
                            currentMessage.isMainMessage ? currentMessage.id : undefined,
                            !currentMessage.isMainMessage ? currentMessage.id : undefined
                        )}
                        onCancel={() => handleCancelLikes(
                            currentMessage.isMainMessage ? currentMessage.id : undefined,
                            !currentMessage.isMainMessage ? currentMessage.id : undefined
                        )}
                    />
                </div>
            </div>
        </motion.div>
    );
}

interface ViewNavigationDesktopProps {
    hasPhoto: boolean;
    hasReplies: boolean;
    canNavigatePrevious: boolean;
    canNavigateNext: boolean;
    currentViewIndex: number;
    walkResult: WalkResult;
    handlePreviousView: () => void;
    handleNextView: () => void;
    t: (key: string, options?: any) => string;
}

interface ViewNavigationMobileProps {
    canNavigatePrevious: boolean;
    canNavigateNext: boolean;
    handlePreviousView: () => void;
    handleNextView: () => void;
    toggleDrawer: () => void;
    t: (key: string, options?: any) => string;
}

function ViewNavigationDesktop({
    hasPhoto,
    hasReplies,
    canNavigatePrevious,
    canNavigateNext,
    currentViewIndex,
    walkResult,
    handlePreviousView,
    handleNextView,
    t
}: ViewNavigationDesktopProps) {

    let displayText = null;
    if (hasPhoto && currentViewIndex === -1) {
        displayText = '📷';
    } else if (hasReplies) {
        if (currentViewIndex === 0) {
            displayText = t('letter.hasReplies');
        } else {
            displayText = t('letter.replyCount', {current: currentViewIndex, total: walkResult.replies.length});
        }
    }

    return (
        <motion.div
            className={styles.navigation}
            initial={{y: 20, opacity: 0}}
            animate={{y: 0, opacity: 1}}
            transition={{delay: 0.5, duration: 0.6}}
        >
            <button
                onClick={handlePreviousView}
                disabled={!canNavigatePrevious}
                className={styles.navArrow}
                onMouseUp={(e) => e.currentTarget.blur()}
            >
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                    <path d="M15 18l-6-6 6-6" stroke="currentColor" strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"/>
                </svg>
            </button>
            <p className={styles.hasReplies}>
                {displayText}
            </p>
            <button
                onClick={handleNextView}
                disabled={!canNavigateNext}
                className={styles.navArrow}
                onMouseUp={(e) => e.currentTarget.blur()}
            >
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                    <path d="M9 18l6-6-6-6" stroke="currentColor" strokeWidth="3" strokeLinecap="round"
                          strokeLinejoin="round"/>
                </svg>
            </button>
        </motion.div>
    );
}

function ViewNavigationMobile({
    canNavigatePrevious,
    canNavigateNext,
    handlePreviousView,
    handleNextView,
    toggleDrawer,
    t
}: ViewNavigationMobileProps) {
    return (
        <motion.div
            className={styles.navigationMobile}
        >
            <button
                onClick={handlePreviousView}
                disabled={!canNavigatePrevious}
                className={styles.navArrow}
                onMouseUp={(e) => e.currentTarget.blur()}
            >
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                    <path d="M15 18l-6-6 6-6" stroke="currentColor" strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"/>
                </svg>
            </button>
            
            <motion.button
                className={styles.navigationFab}
                onClick={toggleDrawer}
                aria-label={t('letter.actionMenu')}
            >
                <div
                    className={styles.toggleIcon}
                >
                    +
                </div>
            </motion.button>
            
            <button
                onClick={handleNextView}
                disabled={!canNavigateNext}
                className={styles.navArrow}
                onMouseUp={(e) => e.currentTarget.blur()}
            >
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                    <path d="M9 18l6-6-6-6" stroke="currentColor" strokeWidth="3" strokeLinecap="round"
                          strokeLinejoin="round"/>
                </svg>
            </button>
        </motion.div>
    );
}

interface ActionButtonsProps {
    walkResult: WalkResult;
    replyDraft: string;
    handleComposeReply: () => void;
    handleReturnClick: () => void;
    t: (key: string, options?: any) => string;
    isMobile: boolean;
    isDrawerOpen: boolean;
    toggleDrawer: () => void;
}

function ActionButtonsDesktop({
    walkResult,
    replyDraft,
    handleComposeReply,
    handleReturnClick,
    t
}: Omit<ActionButtonsProps, 'isMobile' | 'isDrawerOpen' | 'toggleDrawer'>) {
    return (
        <motion.div
            className={styles.actions}
            initial={{y: 20, opacity: 0}}
            animate={{y: 0, opacity: 1}}
            transition={{delay: 0.6, duration: 0.6}}
        >
            {walkResult.canReply && walkResult.replyProofKey && (
                <Button onClick={handleComposeReply} variant="secondary">
                    {replyDraft.trim() ? t('letter.composeReplyDraft') : t('letter.composeReply')}
                </Button>
            )}
            <Button onClick={handleReturnClick} variant="primary">
                {t('letter.returnButton')}
            </Button>
        </motion.div>
    );
}

interface ActionButtonsMobileProps {
    walkResult: WalkResult;
    handleComposeReply: () => void;
    handleReturnClick: () => void;
    onInventoryOpen: () => void;
    isOpen: boolean;
    onClose: () => void;
    t: (key: string, options?: any) => string;
}

function ActionButtonsMobile({
    walkResult,
    handleComposeReply,
    handleReturnClick,
    onInventoryOpen,
    isOpen,
    onClose,
    t
}: ActionButtonsMobileProps) {
    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        className={styles.mobileActionBackdrop}
                        onClick={onClose}
                        initial={{opacity: 0}}
                        animate={{opacity: 1}}
                        exit={{opacity: 0}}
                        transition={{duration: 0.2}}
                    />
                    
                    {/* Drawer */}
                    <motion.div
                        className={styles.mobileBottomDrawer}
                        initial={{y: '100%'}}
                        animate={{y: 0}}
                        exit={{y: '100%'}}
                        transition={{
                            type: 'spring',
                            damping: 25,
                            stiffness: 300
                        }}
                    >
                        <div className={styles.mobileBottomBarButtons}>
                            <button 
                                className={styles.mobileBottomBarButton}
                                onClick={() => {
                                    onInventoryOpen();
                                    onClose();
                                }}
                                aria-label={t('inventory.openInventory')}
                            >
                                <img 
                                    src={backpackIcon} 
                                    alt="" 
                                    className={styles.mobileBottomBarIcon}
                                />
                                <span className={styles.mobileBottomBarLabel}>
                                    {t('inventory.title')}
                                </span>
                            </button>
                            
                            <button 
                                className={`${styles.mobileBottomBarButton} ${!walkResult.canReply || !walkResult.replyProofKey ? styles.buttonDisabled : ''}`}
                                onClick={walkResult.canReply && walkResult.replyProofKey ? () => {
                                    handleComposeReply();
                                    onClose();
                                } : undefined}
                                disabled={!walkResult.canReply || !walkResult.replyProofKey}
                                aria-label={t('letter.composeReply')}
                            >
                                <svg 
                                    className={styles.mobileBottomBarIcon} 
                                    viewBox="0 0 24 24" 
                                    fill="none" 
                                    stroke="currentColor"
                                >
                                    <path d="M3 20.29V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8.29l-4.18 4.18A1 1 0 0 1 3 20.29z"/>
                                    <path d="M7 10h10M7 14h6"/>
                                </svg>
                                <span className={styles.mobileBottomBarLabel}>
                                    {t('letter.composeReply')}
                                </span>
                            </button>
                            
                            <button 
                                className={styles.mobileBottomBarButton}
                                onClick={() => {
                                    handleReturnClick();
                                    onClose();
                                }}
                                aria-label={t('letter.returnButton')}
                            >
                                <svg 
                                    className={styles.mobileBottomBarIcon} 
                                    viewBox="0 0 24 24" 
                                    fill="none" 
                                    stroke="currentColor"
                                >
                                    <path d="M19 12H5M12 19l-7-7 7-7"/>
                                </svg>
                                <span className={styles.mobileBottomBarLabel}>
                                    {t('letter.returnButton')}
                                </span>
                            </button>
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}

function FloatingMenu({inventory, onInventoryOpen}: FloatingMenuProps) {
    return (
        <>
            {inventory.shell > 0 && (
                <motion.div
                    className={styles.topButtons}
                    initial={{x: -20, opacity: 0}}
                    animate={{x: 0, opacity: 1}}
                    transition={{delay: 0.1, duration: 0.5}}
                >
                    <InventoryButton onClick={onInventoryOpen} />
                </motion.div>
            )}
        </>
    );
}

function LetterScreenHeader({t}: LetterScreenHeaderProps) {
    return (
        <motion.div
            className={styles.header}
            initial={{y: -20, opacity: 0}}
            animate={{y: 0, opacity: 1}}
            transition={{delay: 0.2, duration: 0.6}}
        >
            <h1 className={styles.title}>{t('letter.title')}</h1>
            <p className={styles.subtitle}>
                {t('letter.subtitle')}
            </p>
        </motion.div>
    );
}

interface ReplyComposerOverlayProps {
    isComposerOpen: boolean;
    isComposerFullscreen: boolean;
    isMobile: boolean;
    replyDraft: string;
    setReplyDraft: (value: string) => void;
    isLoading: boolean;
    textareaRef: React.RefObject<HTMLTextAreaElement | null>;
    handleExpandComposer: () => void;
    handleCollapseComposer: () => void;
    handleCloseComposer: () => void;
    handleSendReply: () => void;
    doesReplyInValid: (reply: string) => boolean;
    t: (key: string) => string;
}

function ReplyComposerOverlay({
    isComposerOpen,
    isComposerFullscreen,
    isMobile,
    replyDraft,
    setReplyDraft,
    isLoading,
    textareaRef,
    handleExpandComposer,
    handleCollapseComposer,
    handleCloseComposer,
    handleSendReply,
    doesReplyInValid,
    t
}: ReplyComposerOverlayProps) {
    return (
        <AnimatePresence>
            {isComposerOpen && (
                <motion.div
                    className={`${styles.replyComposer} ${isComposerFullscreen ? styles.replyComposerFullscreen : ''}`}
                    initial={isMobile && isComposerFullscreen ? {opacity: 0} : {y: '100%', opacity: 0}}
                    animate={isMobile && isComposerFullscreen ? {opacity: 1} : {y: 0, opacity: 1}}
                    exit={isMobile && isComposerFullscreen ? {opacity: 0} : {y: '100%', opacity: 0}}
                    transition={isMobile && isComposerFullscreen ? {duration: 0.2} : {
                        type: 'spring',
                        damping: 25,
                        stiffness: 200
                    }}
                >
                    <div className={styles.composerHeader}>
                        {!isMobile && (
                            <button
                                className={styles.composerButton}
                                onClick={isComposerFullscreen ? handleCollapseComposer : handleExpandComposer}
                                title={isComposerFullscreen ? "Restore" : "Maximize"}
                            >
                                {isComposerFullscreen ? '◱' : '□'}
                            </button>
                        )}
                        <button
                            className={styles.composerButton}
                            onClick={handleCloseComposer}
                            title="Minimize"
                        >
                            —
                        </button>
                    </div>

                    <div className={styles.composerBody}>
                    <textarea
                        ref={textareaRef}
                        className={styles.composerTextarea}
                        value={replyDraft}
                        onChange={(e) => setReplyDraft(e.target.value)}
                        placeholder={t('compose.replyPlaceholder')}
                    />
                    </div>

                    <div className={styles.composerFooter}>
                        <Button
                            onClick={handleSendReply}
                            variant="primary"
                            disabled={doesReplyInValid(replyDraft) || isLoading}
                        >
                            {isLoading ? t('lighthouse.sending') : t('lighthouse.sendButton')}
                        </Button>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}

interface ReturnConfirmationModalProps {
    showReturnModal: boolean;
    setShowReturnModal: (value: boolean) => void;
    isLoading: boolean;
    handleDiscardReplyAndReturn: () => void;
    handleSendReplyAndReturn: () => void;
    t: (key: string) => string;
}

function ReturnConfirmationModal({
    showReturnModal,
    setShowReturnModal,
    isLoading,
    handleDiscardReplyAndReturn,
    handleSendReplyAndReturn,
    t
}: ReturnConfirmationModalProps) {
    return (
        <Modal
            isOpen={showReturnModal}
            onClose={() => setShowReturnModal(false)}
            title={t('letter.returnWithDraft.title')}
            showCloseButton={true}
        >
            <div className={styles.modalContent}>
                <p className={styles.modalMessage}>{t('letter.returnWithDraft.message')}</p>
                <div className={styles.modalActions}>
                    <Button
                        onClick={handleDiscardReplyAndReturn}
                        variant="secondary"
                    >
                        {t('letter.returnWithDraft.discard')}
                    </Button>
                    <Button
                        onClick={handleSendReplyAndReturn}
                        variant="primary"
                        disabled={isLoading}
                    >
                        {isLoading ? t('lighthouse.sending') : t('letter.returnWithDraft.send')}
                    </Button>
                </div>
            </div>
        </Modal>
    );
}

export function LetterScreen({walkResult, onContinueWalking}: LetterScreenProps) {
    const {t} = useTranslation();
    const [theme] = useAtom(themeAtom);
    const [inventory] = useAtom(inventoryAtom);
    const [, decrementShellCount] = useAtom(decrementShellCountAtom);
    const [currentViewIndex, setCurrentViewIndex] = useState(() => 
        walkResult.photoUrl ? -1 : 0
    ); // Start at photo if exists, otherwise at main message
    const [replyDraft, setReplyDraft] = useState('');
    const [isComposerOpen, setIsComposerOpen] = useState(false);
    const [isComposerFullscreen, setIsComposerFullscreen] = useState(false);
    const [showReturnModal, setShowReturnModal] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [isMobile, setIsMobile] = useState(false);
    const [isInventoryOpen, setIsInventoryOpen] = useState(false);
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    
    // Likes state management
    const [pendingLikes, setPendingLikes] = useState<Map<string, number>>(new Map());
    const localShellCount = useRef(inventory.shell);

    const {src: mainBackgroundImage, blur: mainBlur} = useProgressiveImage({
        src: theme === 'night' ? mainBgNight : mainBgMorning,
        placeholder: theme === 'night' ? mainPlaceholderNight : mainPlaceholderMorning
    });

    const {src: letterBackgroundImage, blur: letterBlur} = useProgressiveImage({
        src: theme === 'night' ? letterBgNight : letterBg,
        placeholder: theme === 'night' ? letterPlaceholderNight : letterPlaceholder
    });

    const allMessages = [
        {content: walkResult.content, createdAt: walkResult.createdAt, isMainMessage: true, id: walkResult.id, likes: walkResult.likes},
        ...walkResult.replies.map(reply => ({
            content: reply.content,
            createdAt: reply.createdAt,
            isMainMessage: false,
            id: reply.id,
            likes: reply.likes
        }))
    ];

    const hasPhoto = !!walkResult.photoUrl;
    const hasReplies = walkResult.replies.length > 0;
    const canNavigatePrevious = currentViewIndex > (hasPhoto ? -1 : 0);
    const canNavigateNext = currentViewIndex < walkResult.replies.length; // Main message (0) + replies
    const currentMessage = hasPhoto && currentViewIndex === -1
        ? allMessages[0]  // Use main message when viewing photo
        : allMessages[Math.max(0, currentViewIndex)]; // Index 0 = main message, 1+ = replies


    const handlePreviousView = () => {
        if (canNavigatePrevious) {
            setCurrentViewIndex(currentViewIndex - 1);
        }
    };

    const handleNextView = () => {
        if (canNavigateNext) {
            setCurrentViewIndex(currentViewIndex + 1);
        }
    };

    const handleComposeReply = () => {
        if (walkResult.canReply && walkResult.replyProofKey) {
            setIsComposerOpen(true);
            // Auto-maximize on mobile
            if (isMobile) {
                setIsComposerFullscreen(true);
            }
        }
    };

    const handleCloseComposer = () => {
        setIsComposerOpen(false);
        setIsComposerFullscreen(false);
    };

    const handleExpandComposer = () => {
        setIsComposerFullscreen(true);
    };

    const handleCollapseComposer = () => {
        setIsComposerFullscreen(false);
    };

    const handleSendReply = () => {
        const trimmedContent = replyDraft.trim();
        if (!trimmedContent || !walkResult.canReply || !walkResult.replyProofKey) return;

        setIsLoading(true);
        const replyData: InputReply = {
            messageId: walkResult.id,
            content: trimmedContent,
            replyCount: walkResult.replyCount,
            proofKey: walkResult.replyProofKey
        };

        services.serverService.sendReply(replyData).then(r => {
            if (!r.success) {
                services.logger.error(r.error);
            }
            setIsLoading(false);
            setReplyDraft('');
            setIsComposerOpen(false);
            setIsComposerFullscreen(false);
            onContinueWalking();
        }).catch((e) => {
            services.logger.error(e);
            setIsLoading(false);
        });
    };

    const handleLikeClick = (messageId?: number, replyId?: number) => {
        if (localShellCount.current <= 0) return;
        
        const key = messageId !== undefined ? `message-${messageId}` : `reply-${replyId}`;
        
        setPendingLikes(prev => {
            const newMap = new Map(prev);
            newMap.set(key, (newMap.get(key) || 0) + 1);
            return newMap;
        });
        
        localShellCount.current -= 1;
    };

    const handleCancelLikes = (messageId?: number, replyId?: number) => {
        const key = messageId !== undefined ? `message-${messageId}` : `reply-${replyId}`;
        const likesToCancel = pendingLikes.get(key) || 0;
        
        localShellCount.current += likesToCancel;
        
        setPendingLikes(prev => {
            const newMap = new Map(prev);
            newMap.delete(key);
            return newMap;
        });
    };

    const submitPendingLikes = async (): Promise<boolean> => {
        if (pendingLikes.size === 0) return true;
        
        // Build a single API payload with all pending likes
        const likeData: InputLikeBottle = {};
        const replies: { replyId: number; shell: number; }[] = [];
        
        for (const [key, shellCount] of pendingLikes.entries()) {
            if (key.startsWith('message-')) {
                const messageId = parseInt(key.replace('message-', ''));
                likeData.message = {
                    messageId,
                    shell: shellCount
                };
            } else if (key.startsWith('reply-')) {
                const replyId = parseInt(key.replace('reply-', ''));
                replies.push({
                    replyId,
                    shell: shellCount
                });
            }
        }
        
        // Add replies array if we have any
        if (replies.length > 0) {
            likeData.replies = replies;
        }
        
        // Submit all likes in a single API call
        const result = await services.serverService.likeBottle(likeData);
        if (!result.success) {
            services.logger.errors('Failed to submit likes:', result.error);
            return false;
        }
        
        // Deduct shells from inventory based on actual amount spent
        const shellsSpent = result.data.totalShellsSpent;
        if (shellsSpent > 0) {
            decrementShellCount(shellsSpent);
            localShellCount.current = Math.max(0, localShellCount.current - shellsSpent);
        }
        
        setPendingLikes(new Map());
        return true;
    };

    const handleReturnClick = async () => {
        // Always submit pending likes first (if any)
        if (pendingLikes.size > 0) {
            await submitPendingLikes();
        }
        
        // Only show modal if there's a reply draft
        if (replyDraft.trim()) {
            setShowReturnModal(true);
        } else {
            onContinueWalking();
        }
    };

    const handleSendReplyAndReturn = async () => {
        setIsLoading(true);
        let success = true;
        
        // Send reply
        const trimmedContent = replyDraft.trim();
        if (trimmedContent && walkResult.canReply && walkResult.replyProofKey) {
            const replyData: InputReply = {
                messageId: walkResult.id,
                content: trimmedContent,
                replyCount: walkResult.replyCount,
                proofKey: walkResult.replyProofKey
            };
            
            const result = await services.serverService.sendReply(replyData);
            if (!result.success) {
                services.logger.error(result.error);
                success = false;
            }
        }
        
        setIsLoading(false);
        setShowReturnModal(false);
        
        if (success) {
            setReplyDraft('');
            setIsComposerOpen(false);
            setIsComposerFullscreen(false);
            onContinueWalking();
        }
    };

    const handleDiscardReplyAndReturn = () => {
        // Only discard the reply draft (likes already sent in handleReturnClick)
        setReplyDraft('');
        setIsComposerOpen(false);
        setIsComposerFullscreen(false);
        setShowReturnModal(false);
        onContinueWalking();
    };

    const toggleDrawer = () => {
        setIsDrawerOpen(!isDrawerOpen);
    };

    // Detect mobile on mount
    useEffect(() => {
        const checkMobile = () => {
            setIsMobile(window.innerWidth <= 480);
        };

        checkMobile();
        window.addEventListener('resize', checkMobile);

        return () => window.removeEventListener('resize', checkMobile);
    }, []);

    // Auto-focus textarea when composer opens
    useEffect(() => {
        if (isComposerOpen && textareaRef.current) {
            const textarea = textareaRef.current;
            textarea.focus();
            // Place cursor at end
            textarea.setSelectionRange(textarea.value.length, textarea.value.length);
        }
    }, [isComposerOpen]);


    return (
        <>
            <motion.div
                className={`${styles.container} ${
                    mainBlur ? progressiveStyles.blur : progressiveStyles.loaded
                }`}
                style={{backgroundImage: `url(${mainBackgroundImage})`}}
                initial={{opacity: 0}}
                animate={{opacity: 1}}
                exit={{opacity: 0}}
                transition={{duration: 0.8}}
            >
                <div className={styles.content}>
                    {!isMobile && (
                        <FloatingMenu
                            inventory={inventory}
                            onInventoryOpen={() => setIsInventoryOpen(true)}
                        />
                    )}

                    <LetterScreenHeader t={t} />

                    <div className={styles.contentWrapper}>
                        {/* LetterContainer always rendered, underneath */}
                        <LetterContainer
                            currentMessage={currentMessage}
                            pendingLikes={pendingLikes}
                            localShellCount={localShellCount}
                            handleLikeClick={handleLikeClick}
                            handleCancelLikes={handleCancelLikes}
                            isComposerOpen={isComposerOpen}
                            backgroundImage={letterBackgroundImage}
                            blur={letterBlur}
                        />
                        
                        {/* VintagePhoto only rendered when photoUrl exists */}
                        {walkResult.photoUrl && (
                            <VintagePhoto
                                src={walkResult.photoUrl}
                                alt="Attached photo"
                                currentViewIndex={currentViewIndex}
                            />
                        )}
                    </div>

                    {isMobile ? (
                        <ViewNavigationMobile
                            canNavigatePrevious={canNavigatePrevious}
                            canNavigateNext={canNavigateNext}
                            handlePreviousView={handlePreviousView}
                            handleNextView={handleNextView}
                            toggleDrawer={toggleDrawer}
                            t={t}
                        />
                    ) : (
                        <ViewNavigationDesktop
                            hasPhoto={hasPhoto}
                            hasReplies={hasReplies}
                            canNavigatePrevious={canNavigatePrevious}
                            canNavigateNext={canNavigateNext}
                            currentViewIndex={currentViewIndex}
                            walkResult={walkResult}
                            handlePreviousView={handlePreviousView}
                            handleNextView={handleNextView}
                            t={t}
                        />
                    )}

                    {!isMobile && (
                        <ActionButtonsDesktop
                            walkResult={walkResult}
                            replyDraft={replyDraft}
                            handleComposeReply={handleComposeReply}
                            handleReturnClick={handleReturnClick}
                            t={t}
                        />
                    )}
                </div>

            </motion.div>

            <ReplyComposerOverlay 
                isComposerOpen={isComposerOpen}
                isComposerFullscreen={isComposerFullscreen}
                isMobile={isMobile}
                replyDraft={replyDraft}
                setReplyDraft={setReplyDraft}
                isLoading={isLoading}
                textareaRef={textareaRef}
                handleExpandComposer={handleExpandComposer}
                handleCollapseComposer={handleCollapseComposer}
                handleCloseComposer={handleCloseComposer}
                handleSendReply={handleSendReply}
                doesReplyInValid={doesReplyInValid}
                t={t}
            />

            <ReturnConfirmationModal 
                showReturnModal={showReturnModal}
                setShowReturnModal={setShowReturnModal}
                isLoading={isLoading}
                handleDiscardReplyAndReturn={handleDiscardReplyAndReturn}
                handleSendReplyAndReturn={handleSendReplyAndReturn}
                t={t}
            />

            <InventoryModal 
                isOpen={isInventoryOpen} 
                onClose={() => setIsInventoryOpen(false)} 
            />

            {isMobile && (
                <ActionButtonsMobile
                    walkResult={walkResult}
                    handleComposeReply={handleComposeReply}
                    handleReturnClick={handleReturnClick}
                    onInventoryOpen={() => setIsInventoryOpen(true)}
                    isOpen={isDrawerOpen}
                    onClose={() => setIsDrawerOpen(false)}
                    t={t}
                />
            )}
        </>
    );
}

function doesReplyInValid(reply: string | undefined): boolean {
    if (!reply) return true;
    const trimmed = reply.trim();
    return trimmed.length < REPLY_MIN_LENGTH;
}

interface VintagePhotoProps {
    src: string;
    alt: string;
    currentViewIndex: number;
}

function VintagePhoto({ src, alt, currentViewIndex }: VintagePhotoProps) {
    const photoRef = useRef<HTMLDivElement>(null);

    // Calculate slide position based on current view index
    const getSlidePosition = useCallback(() => {
        if (currentViewIndex === -1) {
            return {
                x: 0,
                opacity: 1
            }; // Photo in view, covering content
        }
        
        const slideDistance = window.innerWidth * 1.2; // Slide completely offscreen
        
        if (currentViewIndex === 0) {
            return {
                x: -slideDistance,
                opacity: 1 // Keep full opacity when offscreen
            }; // Slide left for main message
        }
        
        return {
            x: slideDistance,
            opacity: 1 // Keep full opacity when offscreen
        }; // Slide right for replies
    }, [currentViewIndex]);


    const slideValues = getSlidePosition();

    return (
        <motion.div
            ref={photoRef}
            className={styles.photoOverlayContainer}
            initial={{x: 0, opacity: 1}}
            animate={{
                x: slideValues.x,
                opacity: slideValues.opacity
            }}
            transition={{
                duration: 0.5,
                ease: "easeInOut"
            }}
        >
            <div className={styles.photoContent}>
                <div className={styles.photoFrame}>
                    <img src={src} alt={alt} className={styles.photo} />
                </div>
            </div>
        </motion.div>
    );
}

interface LikesClusterProps {
    likes: number;
    pendingLikes: number;
    canLike: boolean;
    onLike: () => void;
    onCancel: () => void;
}

function LikesCluster({ likes, pendingLikes, canLike, onLike, onCancel }: LikesClusterProps) {
    const totalLikes = likes + pendingLikes;
    const hasPendingLikes = pendingLikes > 0;
    
    return (
        <div className={styles.likesCluster}>
            {hasPendingLikes && (
                <button
                    className={styles.cancelButton}
                    onClick={onCancel}
                    title="Cancel likes"
                >
                    ×
                </button>
            )}
            <button 
                className={`${styles.likesButton} ${!canLike ? styles.likesButtonDisabled : ''}`}
                onClick={onLike}
                disabled={!canLike}
            >
                <img src={shellIcon} alt="Shell" className={styles.shellIcon} />
                <span className={styles.likesCount}>{totalLikes}</span>
            </button>
        </div>
    );
}