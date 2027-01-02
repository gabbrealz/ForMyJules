import { CheckIcon } from "lucide-react"
import { cn } from "cn"

import { Badge } from "#components/ui/badge"

import { useBoothSessionContext } from "../session/booth-session-context"

/** Who is in the booth. A check mark and a coloured border mean that person is ready. */
export function GroupRoster() {
  const { state, me } = useBoothSessionContext()
  if (!state) return null

  return (
    <ul className="flex flex-wrap gap-2">
      {state.members.map((member) => (
        <li
          key={member.id}
          className={cn(
            "flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-sm",
            member.ready && "border-primary",
          )}
        >
          <span className="max-w-32 truncate font-medium">
            {member.name}
            {member.id === me && " (you)"}
          </span>
          {member.status === "waiting" ? (
            <Badge variant="outline">Next round</Badge>
          ) : (
            member.ready && (
              <CheckIcon className="size-4 text-primary" aria-label="Ready" />
            )
          )}
        </li>
      ))}
    </ul>
  )
}
