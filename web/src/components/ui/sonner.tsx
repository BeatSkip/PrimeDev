import { Toaster as Sonner, type ToasterProps } from 'sonner';
import { useStore } from '@/store/useStore';

function Toaster(props: ToasterProps) {
  const theme = useStore((s) => s.settings.theme);
  const resolved =
    theme === 'system'
      ? typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: light)').matches
        ? 'light'
        : 'dark'
      : theme;

  return (
    <Sonner
      theme={resolved}
      position="bottom-right"
      offset={{ bottom: 18, right: 18 }}
      mobileOffset={{ bottom: 78, right: 12 }}
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            'group toast group-[.toaster]:bg-card group-[.toaster]:text-foreground group-[.toaster]:border-border-strong group-[.toaster]:shadow-xl rounded-xl text-xs',
          title: 'text-[12.5px] font-semibold',
          description: 'text-muted-foreground text-[11.5px] leading-relaxed',
          actionButton: 'bg-primary text-primary-foreground',
          cancelButton: 'bg-muted text-muted-foreground',
        },
      }}
      {...props}
    />
  );
}

export { Toaster };
