"use client"

import {
  TbAlertOctagon,
  TbAlertTriangle,
  TbCircleCheck,
  TbInfoCircle,
  TbLoader2,
} from "react-icons/tb"
import { Toaster as Sonner, type ToasterProps } from "sonner"

// Light-only: the dashboard is read outdoors in the field, so no theme provider.
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      className="toaster group"
      icons={{
        success: <TbCircleCheck className="size-4" />,
        info: <TbInfoCircle className="size-4" />,
        warning: <TbAlertTriangle className="size-4" />,
        error: <TbAlertOctagon className="size-4" />,
        loading: <TbLoader2 className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
