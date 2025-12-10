import {useMemo, useState} from 'react';
import {useAtom} from 'jotai';
import {useTranslation} from 'react-i18next';
import {themeAtom} from '../atoms/theme';
import {Button} from '../components/Button';
import {Modal} from '../components/Modal';
import {motion} from 'framer-motion';
import {useProgressiveImage} from '../hooks/useProgressiveImage';
import {useViewportDimensions} from '../hooks/useViewportDimensions';
import styles from './WorldMapScreen.module.css';
import progressiveStyles from '../styles/progressive-image.module.css';
import worldMapMorning from '../assets/world-map-morning.webp';
import worldMapNight from '../assets/world-map-night.webp';
import worldMapMorningPlaceholder from '../assets/world-map-morning-placeholder.webp';
import worldMapNightPlaceholder from '../assets/world-map-night-placeholder.webp';
import mapPinIcon from '../assets/map-pin.webp';

interface WorldMapScreenProps {
    onReturn: () => void;
    onLighthouseClick: () => void;
}

type LocationId = 'souvenirShop' | 'trashBin' | 'bulletinBoard' | 'lighthouse';

interface Location {
    id: LocationId;
    x: number; // X coordinate in original image (0 to 752)
    y: number; // Y coordinate in original image (0 to 1392)
}

// Original image dimensions  
const ORIGINAL_WIDTH = 752;
const ORIGINAL_HEIGHT = 1392;

// Pin locations using original absolute coordinates
const locations: Location[] = [
    {
        id: 'souvenirShop',
        x: 120,   // 200px from left in original 752px width
        y: 1000   // 1200px from top in original 1392px height
    },
    {
        id: 'trashBin',
        x: 530,   // 620px from left
        y: 1050   // 1220px from top
    },
    {
        id: 'bulletinBoard',
        x: 520,   // 460px from left
        y: 630   // 1000px from top
    },
    {
        id: 'lighthouse',
        x: 490,   // 500px from left
        y: 390    // 400px from top
    }
];

export function WorldMapScreen({onReturn, onLighthouseClick}: WorldMapScreenProps) {
    const {t} = useTranslation('worldmap');
    const [theme] = useAtom(themeAtom);
    const [selectedLocation, setSelectedLocation] = useState<LocationId | null>(null);
    const {width: viewportWidth, height: viewportHeight} = useViewportDimensions();

    const {src: backgroundImage, blur} = useProgressiveImage({
        src: theme === 'morning' ? worldMapMorning : worldMapNight,
        placeholder: theme === 'morning' ? worldMapMorningPlaceholder : worldMapNightPlaceholder
    });

    // Calculate background dimensions maintaining 9:16 aspect ratio
    const backgroundDimensions = useMemo(() => {
        const aspectRatio = 9 / 16; // width / height
        
        // Account for Shell container max-width constraints
        // Shell.module.css: max-width 1200px on screens > 641px, 1184px on screens > 1201px
        // We use 1200px because the Shell component constrains the entire app layout to this width
        // on desktop screens to maintain a centered, contained design. Without accounting for this,
        // the map positioning calculation would use the full viewport width (e.g., 1920px) while
        // being rendered inside a 1200px container, causing the map to appear shifted to the right.
        const effectiveWidth = viewportWidth > 1201 
            ? Math.min(viewportWidth, 1184)
            : viewportWidth > 641 
                ? Math.min(viewportWidth, 1200)
                : viewportWidth;
        
        const viewportAspectRatio = effectiveWidth / viewportHeight;

        let width, height, left, top;

        if (viewportAspectRatio > aspectRatio) {
            // Wide screens: prioritize height (existing behavior)
            height = viewportHeight;
            width = height * aspectRatio;
            left = (effectiveWidth - width) / 2;
            top = 0;
        } else {
            // Narrow screens: prioritize width to prevent horizontal compression
            width = effectiveWidth;
            height = width / aspectRatio;
            left = 0;
            top = (viewportHeight - height) / 2;
        }

        return {
            width: Math.round(width),
            height: Math.round(height),
            left: left > 0 ? Math.round(left) : 0,
            top: top > 0 ? Math.round(top) : 0
        };
    }, [viewportWidth, viewportHeight]);

    const handlePinClick = (locationId: LocationId) => {
        setSelectedLocation(locationId);
    };

    const handleGoToLocation = (locationId: LocationId) => {
        setSelectedLocation(null);
        if (locationId === 'lighthouse') {
            onLighthouseClick();
        }
        // For other locations, they're temporarily closed so we just close the modal
    };

    const handleCloseModal = () => {
        setSelectedLocation(null);
    };

    return (
        <motion.div
            className={`${styles.container} ${
                blur ? progressiveStyles.blur : progressiveStyles.loaded
            }`}
            initial={{opacity: 0, y: 20}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -20}}
            transition={{duration: 0.5}}
        >
            {/* Combined background and map container */}
            <motion.div
                className={styles.mapContainer}
                style={{
                    width: backgroundDimensions.width,
                    height: backgroundDimensions.height,
                    left: backgroundDimensions.left,
                    top: backgroundDimensions.top,
                    backgroundImage: `url(${backgroundImage})`,
                }}
                initial={{scale: 0.95, opacity: 0}}
                animate={{scale: 1, opacity: 1}}
                transition={{delay: 0.4, duration: 0.6}}
            >

                {/* Close button at top-right */}
                <motion.button
                    className={styles.closeButton}
                    onClick={onReturn}
                    initial={{opacity: 0, scale: 0.8}}
                    animate={{opacity: 1, scale: 1}}
                    transition={{delay: 0.6, duration: 0.4}}
                    aria-label="Close"
                >
                    ×
                </motion.button>

                {locations.map((location, index) => {
                    // Calculate pin position as percentage of the container
                    const pinPercentX = (location.x / ORIGINAL_WIDTH) * 100;
                    const pinPercentY = (location.y / ORIGINAL_HEIGHT) * 100;

                    return (
                        <motion.button
                            key={location.id}
                            className={styles.mapPin}
                            style={{
                                position: 'absolute',
                                left: `${pinPercentX}%`,
                                top: `${pinPercentY}%`,
                            }}
                            onClick={() => handlePinClick(location.id)}
                            initial={{scale: 0, opacity: 0}}
                            animate={{scale: 1, opacity: 1}}
                            transition={{
                                delay: 0.6 + index * 0.1,
                                duration: 0.4,
                                type: "spring",
                                stiffness: 200
                            }}
                            whileHover={{scale: 1.1}}
                            whileTap={{scale: 0.95}}
                        >
                            <img
                                src={mapPinIcon}
                                alt={t(`locations.${location.id}.name`)}
                                className={styles.pinIcon}
                            />
                        </motion.button>
                    );
                })}
            </motion.div>

            {/* Location Details Modal */}
            {selectedLocation && (
                <Modal isOpen={true} onClose={handleCloseModal} showCloseButton={true}>
                    <div className={styles.locationModal}>
                        <h2 className={styles.locationName}>
                            {t(`locations.${selectedLocation}.name`)}
                        </h2>
                        <p className={styles.locationDescription}>
                            {t(`locations.${selectedLocation}.description`)}
                        </p>

                        <div className={styles.modalActions}>
                            <Button
                                onClick={() => handleGoToLocation(selectedLocation)}
                                variant="primary"
                            >
                                {selectedLocation === 'lighthouse'
                                    ? t('modal.goToButton')
                                    : t('modal.temporarilyClosed')
                                }
                            </Button>
                        </div>
                    </div>
                </Modal>
            )}
        </motion.div>
    );
}