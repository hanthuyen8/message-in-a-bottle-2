import {useState, useEffect} from 'react';
import services from './services';
import {MainScreen} from './routes/MainScreen';
import {ComposeScreen} from './routes/ComposeScreen';
import {ReleaseScreen} from './routes/ReleaseScreen';
import {PrivacyPolicy} from './routes/PrivacyPolicy';
import {TermsOfUse} from './routes/TermsOfUse';
import {LetterScreen} from './routes/LetterScreen';
import {ComposeReplyScreen} from './routes/ComposeReplyScreen';
import {LighthouseScreen} from './routes/LighthouseScreen';
import {BeachWalkScreen} from './routes/BeachWalkScreen';
import {WorldMapScreen} from './routes/WorldMapScreen';
import {MailBoxScreen} from './routes/MailBoxScreen';
import {RoadmapScreen} from './routes/RoadmapScreen';
import {AnimatePresence} from 'framer-motion';
import type { WalkResult } from './services/IServerService';

type Screen = 'main' | 'compose' | 'release' | 'privacy' | 'terms' | 'letter' | 'compose-reply' | 'lighthouse' | 'beach-walk' | 'world-map' | 'mailbox' | 'roadmap';

function App() {
    const [currentScreen, setCurrentScreen] = useState<Screen>('main');
    const [foundWalkResult, setFoundWalkResult] = useState<WalkResult | null>(null);
    const [replyData, setReplyData] = useState<{messageId: number; replyCount: number; proofKey: string} | null>(null);
    const [isReplyRelease, setIsReplyRelease] = useState(false);
    const [beachWalkContinuation, setBeachWalkContinuation] = useState(false);

    const navigateToCompose = () => setCurrentScreen('compose');
    const navigateToRelease = () => {
        setIsReplyRelease(false);
        setCurrentScreen('release');
    };
    const navigateToMain = () => {
        setIsReplyRelease(false);
        setCurrentScreen('main');
    };
    const navigateToPrivacy = () => setCurrentScreen('privacy');
    const navigateToTerms = () => setCurrentScreen('terms');
    const navigateToLighthouse = () => setCurrentScreen('lighthouse');
    const navigateToBeachWalk = (isContinuation = false) => {
        setBeachWalkContinuation(isContinuation);
        setCurrentScreen('beach-walk');
    };
    const navigateToWorldMap = () => setCurrentScreen('world-map');
    const navigateToMailBox = () => setCurrentScreen('mailbox');
    const navigateToRoadmap = () => setCurrentScreen('roadmap');
    const navigateToLetter = (walkResult: WalkResult) => {
        setFoundWalkResult(walkResult);
        setCurrentScreen('letter');
    };
    const handleReplyComplete = () => {
        setIsReplyRelease(true);
        setCurrentScreen('release');
        setReplyData(null);
        setFoundWalkResult(null);
    };

    useEffect(() => {
        // Set up navigation callback for mailbox notifications
        services.eventHandlerService.setNavigateToMailBox(navigateToMailBox);
    }, []);

    return (
        <AnimatePresence mode="wait">
                    {currentScreen === 'main' && (
                        <MainScreen
                            key="main"
                            onWriteLetter={navigateToCompose}
                            onBeachWalk={() => navigateToBeachWalk(false)}
                            onPrivacyClick={navigateToPrivacy}
                            onTermsClick={navigateToTerms}
                            onLighthouseClick={navigateToLighthouse}
                            onWorldMapClick={navigateToWorldMap}
                            onMailBoxClick={navigateToMailBox}
                            onRoadmapClick={navigateToRoadmap}
                        />
                    )}

                    {currentScreen === 'compose' && (
                        <ComposeScreen
                            key="compose"
                            onDone={navigateToRelease}
                            onBack={navigateToMain}
                        />
                    )}

                    {currentScreen === 'release' && (
                        <ReleaseScreen
                            key="release"
                            isReply={isReplyRelease}
                            onComplete={navigateToMain}
                        />
                    )}

                    {currentScreen === 'privacy' && (
                        <PrivacyPolicy
                            key="privacy"
                            onBack={navigateToMain}
                        />
                    )}

                    {currentScreen === 'terms' && (
                        <TermsOfUse
                            key="terms"
                            onBack={navigateToMain}
                        />
                    )}

                    {currentScreen === 'letter' && foundWalkResult && (
                        <LetterScreen
                            key="letter"
                            walkResult={foundWalkResult}
                            onContinueWalking={() => navigateToBeachWalk(true)}
                        />
                    )}

                    {currentScreen === 'compose-reply' && replyData && (
                        <ComposeReplyScreen
                            key="compose-reply"
                            messageId={replyData.messageId}
                            replyCount={replyData.replyCount}
                            proofKey={replyData.proofKey}
                            onDone={handleReplyComplete}
                            onBack={() => setCurrentScreen('letter')}
                        />
                    )}

                    {currentScreen === 'lighthouse' && (
                        <LighthouseScreen
                            key="lighthouse"
                            onReturn={navigateToMain}
                        />
                    )}

                    {currentScreen === 'beach-walk' && (
                        <BeachWalkScreen
                            key="beach-walk"
                            isContinuation={beachWalkContinuation}
                            onTurnBack={navigateToMain}
                            onOpenBottle={navigateToLetter}
                        />
                    )}

                    {currentScreen === 'world-map' && (
                        <WorldMapScreen
                            key="world-map"
                            onReturn={navigateToMain}
                            onLighthouseClick={navigateToLighthouse}
                        />
                    )}

                    {currentScreen === 'mailbox' && (
                        <MailBoxScreen
                            key="mailbox"
                            onReturn={navigateToMain}
                            onLighthouseClick={navigateToLighthouse}
                        />
                    )}

                    {currentScreen === 'roadmap' && (
                        <RoadmapScreen
                            key="roadmap"
                            onReturn={navigateToMain}
                        />
                    )}
        </AnimatePresence>
    );
}

export default App;
