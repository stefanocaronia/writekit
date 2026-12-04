import type { ComponentChildren } from "preact";
import { Icon } from "./icon.tsx";

interface ButtonProps
{
    variant?: "primary" | "secondary";
    icon?: string;
    disabled?: boolean;
    onClick: () => void;
    children: ComponentChildren;
}

export function Button({ variant = "secondary", icon, disabled = false, onClick, children }: ButtonProps)
{
    return (
        <button type="button" class={`button button--${variant}`} disabled={disabled} onClick={onClick}>
            {icon && <Icon name={icon} size={16} />}
            {children}
        </button>
    );
}
