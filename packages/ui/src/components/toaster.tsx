import type { ComponentProps } from "react"
import { Toaster as Sonner } from "sonner"
import { controlTextClasses, popupSurfaceClasses } from "../lib/classes"
import { CircleCheckIcon, CircleHelpIcon, CircleXIcon, LoaderIcon } from "../lib/icons"
import { cn } from "../lib/variants"

export function Toaster({ className, ...props }: ComponentProps<typeof Sonner>) {
  return (
    <Sonner
      className="pointer-events-auto font-sans antialiased"
      offset={16}
      gap={8}
      mobileOffset={{ bottom: "calc(16px + env(safe-area-inset-bottom))", left: 16, right: 16 }}
      toastOptions={{
        unstyled: true,
        classNames: {
          /*
           * A toast is drawn on the same card as every menu and picker, so it reads as part of
           * the app rather than a coloured banner over it. The type lives in the icon alone:
           * sonner joins `toast` with exactly one type key per toast as a plain string, so a
           * per-type class here is never merged away. A toast behind the front one collapses
           * to the front toast's height, so its content is hidden or it would show through.
           */
          toast: cn(
            `flex w-full items-start gap-2.5 px-3.5 py-3 ${controlTextClasses} font-medium`,
            popupSurfaceClasses,
            "[&[data-expanded=false][data-front=false]>*]:opacity-0",
            className,
          ),
          success: "[&>[data-icon]]:text-success-foreground",
          error: "[&>[data-icon]]:text-danger-foreground",
          info: "[&>[data-icon]]:text-muted-foreground",
          loading: "[&>[data-icon]]:text-muted-foreground",
          content: "min-w-0 grow",
          title: "text-pretty",
          description: "mt-0.5 font-normal text-muted-foreground text-pretty",
          icon: "relative mt-px size-4 shrink-0",
        },
      }}
      icons={{
        info: <CircleHelpIcon className="size-4" />,
        success: <CircleCheckIcon className="size-4" />,
        error: <CircleXIcon className="size-4" />,
        loading: <LoaderIcon className="size-4 animate-spin" />,
      }}
      {...props}
    />
  )
}
