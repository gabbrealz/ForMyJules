import { LogOutIcon } from "lucide-react"

import { Button } from "#components/ui/button"
import { CardHeader, CardTitle, CardDescription } from "#components/ui/card"

interface GroupStepCardHeaderProps {
  title: string
  description?: string
  onExit: () => void
}

export function GroupStepCardHeader({ title, description, onExit }: GroupStepCardHeaderProps) {
  return (
    <div className="grid gap-4 @md:grid-cols-[minmax(0,1fr)_auto]">
      <CardHeader>
        <CardTitle className="font-heading">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <span className="mr-6 place-self-end @md:place-self-auto">
        <Button
          type="button"
          className="px-4"
          variant="outline"
          hasRipple={true}
          size="sm"
          onClick={onExit}
        >
          <LogOutIcon /> Leave
        </Button>
      </span>
    </div>
  )
}
