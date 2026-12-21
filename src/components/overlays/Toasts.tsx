import { AnimatePresence, m as motion } from 'motion/react';
import { useUI } from '@/store/ui';

export function Toasts() {
  const toasts = useUI((s) => s.toasts);
  const dismiss = useUI((s) => s.dismissToast);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[90] flex flex-col items-center gap-2">
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            layout
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 500, damping: 36 }}
            className="pointer-events-auto flex min-h-10 max-w-[calc(100vw-32px)] items-center gap-3 rounded-[20px] py-1.5 bg-[rgb(28_28_30/0.88)] pl-4 pr-1.5 text-[13.5px] text-white shadow-[0_12px_40px_-10px_rgb(0_0_0/0.5),inset_0_0_0_0.5px_rgb(255_255_255/0.12)] backdrop-blur-xl"
            role="status"
          >
            <span className="min-w-0 [overflow-wrap:anywhere]">{toast.message}</span>
            {toast.action ? (
              <button
                onClick={() => {
                  toast.action!.run();
                  dismiss(toast.id);
                }}
                className="h-7 shrink-0 rounded-full bg-white/14 px-3 text-[12.5px] font-medium text-[#8fb0ff] transition-colors hover:bg-white/22"
              >
                {toast.action.label}
              </button>
            ) : (
              <span className="w-2" />
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
