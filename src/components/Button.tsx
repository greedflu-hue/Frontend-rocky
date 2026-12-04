import type { ComponentPropsWithoutRef } from 'react';

const variants = {
  primary: 'border-transparent bg-primary text-paper enabled:hover:bg-primary-hover',
  subtle: 'border-line bg-paper text-ink [&:not(:disabled):hover]:border-input-line [&:not(:disabled):hover]:bg-sky-panel',
  danger: 'border-transparent bg-danger text-paper enabled:hover:bg-danger-hover',
};

type ButtonVariant = keyof typeof variants;

export function buttonStyles(variant: ButtonVariant = 'subtle') {
  return `inline-flex min-h-[39px] items-center justify-center gap-2 rounded-[7px] border px-[.84rem] py-[.53rem] text-[.88rem] font-bold motion-safe:active:translate-y-px ${variants[variant]}`;
}

type ButtonProps = ComponentPropsWithoutRef<'button'> & { variant?: ButtonVariant };

export function Button({ variant, className = '', type = 'button', onClick, ...props }: ButtonProps) {
  return <button type={type} onClick={onClick} className={`${buttonStyles(variant)} ${className}`} {...props} />;
}
