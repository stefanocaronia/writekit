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

interface LinkButtonProps
{
    variant?: "primary" | "secondary";
    icon?: string;
    href: string;
    children: ComponentChildren;
}

/** A link that looks like a button, for a control that goes to another screen. */
export function LinkButton({ variant = "secondary", icon, href, children }: LinkButtonProps)
{
    return (
        <a class={`button button--${variant}`} href={href}>
            {icon && <Icon name={icon} size={16} />}
            {children}
        </a>
    );
}
