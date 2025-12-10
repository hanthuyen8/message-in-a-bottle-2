import {useAtom} from 'jotai';
import {useTranslation} from 'react-i18next';
import {inventoryAtom} from '../atoms/inventory';
import {themeAtom} from '../atoms/theme';
import {InventoryData} from '../services/IServerService';
import {Modal} from './Modal';
import {Button} from './Button';
import styles from './InventoryModal.module.css';
import shellIcon from '../assets/shell-icon.webp';

interface InventoryModalProps {
    isOpen: boolean;
    onClose: () => void;
}

// Item configuration for dynamic rendering
const ITEM_CONFIG = {
    shell: {
        icon: shellIcon,
        translationKey: 'inventory.rainbowShell'
    }
    // Future items can be added here:
    // bottle: { icon: bottleIcon, translationKey: 'inventory.bottle' },
    // letter: { icon: letterIcon, translationKey: 'inventory.letter' }
} as const;

export function InventoryModal({isOpen, onClose}: InventoryModalProps) {
    const {t} = useTranslation();
    const [inventory] = useAtom(inventoryAtom);
    const [theme] = useAtom(themeAtom);

    // Filter items with quantity > 0
    const availableItems = Object.entries(inventory)
        .filter(([_, quantity]) => quantity > 0)
        .map(([itemKey, quantity]) => {
            const itemType = itemKey as keyof InventoryData;
            const config = ITEM_CONFIG[itemType];

            if (!config) {
                console.warn(`Unknown item type: ${itemType}`);
                return null;
            }

            return {
                key: itemType,
                quantity,
                icon: config.icon,
                name: t(config.translationKey)
            };
        })
        .filter(e => e != null);

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={t('inventory.title')}>
            <div className={styles.container} data-theme={theme}>
                {availableItems.length > 0 ? (
                    <div className={styles.grid}>
                        {availableItems.map((item) => (
                            <div key={item.key} className={styles.inventoryItem}>
                                <div className={styles.iconContainer}>
                                    <img
                                        src={item.icon}
                                        alt={item.name}
                                        className={styles.itemIcon}
                                    />
                                    <div className={styles.quantityBadge}>
                                        {item.quantity}
                                    </div>
                                </div>
                                <div className={styles.itemName}>
                                    {item.name}
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className={styles.emptyState}>
                        <div className={styles.emptyIcon}>🎒</div>
                        <div className={styles.emptyTitle}>{t('inventory.empty')}</div>
                    </div>
                )}

                <div className={styles.actions}>
                    <Button onClick={onClose} variant="primary">
                        {t('common.back')}
                    </Button>
                </div>
            </div>
        </Modal>
    );
}