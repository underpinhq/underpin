import type { ComponentProps } from "react"
import { Toaster as Sonner } from "sonner"
import { popupSurfaceClasses } from "../../lib/classes"
import { CancelCircleIcon, CheckCircleIcon, HelpIcon, LoadingIcon } from "../../lib/icons"
import { cn } from "../../lib/variants"

/** Shows notifications for six seconds. Set `duration: Infinity` to require dismissal. */
export function Toaster({ className, ...props }: ComponentProps<typeof Sonner>) {
  return (
    <Sonner
      className="pointer-events-auto font-sans antialiased"
      offset={16}
      gap={8}
      duration={6000}
      closeButton
      mobileOffset={{ bottom: "calc(16px + env(safe-area-inset-bottom))", left: 16, right: 16 }}
      toastOptions={{
        unstyled: true,
        classNames: {
          // Hide collapsed content so it cannot show through the front toast.
          toast: cn(
            "flex w-full items-start gap-2.5 px-3.5 py-3 font-medium",
            "text-copy wrap-anywhere",
            popupSurfaceClasses,
            "[&[data-expanded=false][data-front=false]>*]:opacity-0",
            className,
          ),
          success: "[&>[data-icon]]:text-success-ink",
          error: "[&>[data-icon]]:text-danger-ink",
          info: "[&>[data-icon]]:text-ink-muted",
          loading: "[&>[data-icon]]:text-ink-muted",
          content: "min-w-0 grow",
          description: "mt-0.5 font-normal text-copy text-ink-muted",
          icon: "relative mt-px size-4 shrink-0",
          // Sonner renders the close button first, even for an unstyled toast.
          closeButton:
            "order-last -m-1 -mt-0.75 size-6 shrink-0 cursor-pointer rounded-sm p-1 text-ink-muted transition-colors hover:text-ink [&>svg]:size-full",
        },
      }}
      icons={{
        info: <HelpIcon className="size-4" />,
        success: <CheckCircleIcon className="size-4" />,
        error: <CancelCircleIcon className="size-4" />,
        loading: <LoadingIcon className="size-4 animate-spin" />,
      }}
      {...props}
    />
  )
}
