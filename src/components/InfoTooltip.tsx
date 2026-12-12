import { Info } from "lucide-react"
import { Tooltip as TooltipPrimitive } from "radix-ui"

// Corner info tooltip, the home page stat cards' idiom: shows on
// hover, keyboard focus and tap. The stat cards clip their
// descendants (overflow-hidden plus contain:paint in ui/card), so a
// plain absolutely-positioned span is cut off at the card's edges;
// the content therefore renders through Radix's portal on top of the
// page, which also gives it viewport collision handling. Same visual
// language as the old span: below the icon, right-aligned, the
// popover surface with the muted text style.
function InfoTooltip({ text }: { text: string }) {
  return (
    <TooltipPrimitive.Provider delayDuration={0}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>
          <button
            type="button"
            className="rounded-full text-muted-foreground outline-none"
          >
            <Info className="size-3.5" aria-hidden="true" />
          </button>
        </TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            side="bottom"
            align="end"
            sideOffset={4}
            collisionPadding={8}
            className="z-50 w-64 rounded-lg border bg-popover p-2 text-left text-xs leading-relaxed text-popover-foreground shadow-md"
          >
            {text}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  )
}

export default InfoTooltip
