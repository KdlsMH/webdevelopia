"use client"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Link2, Loader2 } from "lucide-react"
import type { User } from "@supabase/supabase-js"

interface JoinProjectModalProps {
  user: User | null
  onClose: () => void
  onJoined: () => void
}

export function JoinProjectModal({ user, onClose, onJoined }: JoinProjectModalProps) {
  const [inviteLink, setInviteLink] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const supabase = createClient()

  const extractToken = (input: string): string => {
    // Handle full URL or just token
    const urlMatch = input.match(/[?&]token=([a-zA-Z0-9-]+)/)
    if (urlMatch) return urlMatch[1]

    // Handle direct token input
    if (/^[a-zA-Z0-9-]+$/.test(input.trim())) {
      return input.trim()
    }

    return input.trim()
  }

  const handleJoin = async () => {
    if (!inviteLink.trim() || !user) return

    setIsLoading(true)
    setError(null)

    try {
      const token = extractToken(inviteLink)

      // Find project by invite token
      const { data: project, error: projectError } = await supabase
        .from("projects")
        .select("id, name")
        .eq("invite_token", token)
        .single()

      if (projectError || !project) {
        setError("Invalid invite link or token. Please check and try again.")
        setIsLoading(false)
        return
      }

      // Check if already a member
      const { data: existingMember } = await supabase
        .from("project_members")
        .select("id")
        .eq("project_id", project.id)
        .eq("user_id", user.id)
        .single()

      if (existingMember) {
        setError("You are already a member of this project.")
        setIsLoading(false)
        return
      }

      // Add user as member
      const { error: memberError } = await supabase.from("project_members").insert({
        project_id: project.id,
        user_id: user.id,
        role: "member",
      })

      if (memberError) {
        console.error("[v0] Error joining project:", memberError)
        setError("Failed to join project. Please try again.")
        setIsLoading(false)
        return
      }

      // Log activity
      await supabase.from("activity_logs").insert({
        project_id: project.id,
        user_id: user.id,
        user_name: user.email,
        action: "joined",
        resource_type: "project",
        resource_name: project.name,
      })

      onJoined()
      onClose()
    } catch (err) {
      console.error("[v0] Error joining project:", err)
      setError("An unexpected error occurred.")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="h-5 w-5" />
            Join Project
          </DialogTitle>
          <DialogDescription>
            Enter the invite link or token shared by your team member to join their project.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="invite-link">Invite Link or Token</Label>
            <Input
              id="invite-link"
              placeholder="Paste invite link or token..."
              value={inviteLink}
              onChange={(e) => {
                setInviteLink(e.target.value)
                setError(null)
              }}
              onKeyDown={(e) => e.key === "Enter" && handleJoin()}
            />
            <p className="text-xs text-muted-foreground">
              Example: https://app.developia.com/join?token=abc123 or just abc123
            </p>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={handleJoin} disabled={!inviteLink.trim() || isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Joining...
                </>
              ) : (
                "Join Project"
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
