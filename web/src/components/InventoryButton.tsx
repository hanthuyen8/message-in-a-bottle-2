import { useTranslation } from 'react-i18next';
import { Button } from './Button';
import styles from './InventoryButton.module.css';
import backpackIcon from '../assets/backpack-icon.webp';

interface InventoryButtonProps {
    onClick: () => void;
}

export function InventoryButton({ onClick }: InventoryButtonProps) {
    const { t } = useTranslation();

    return (
        <Button 
            onClick={onClick} 
            variant="ghost"
            className={styles.inventoryButton}
            aria-label={t('inventory.openInventory')}
        >
            <img 
                src={backpackIcon} 
                alt={t('inventory.title')} 
                className={styles.icon}
            />
        </Button>
    );
}