'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { useAuthSession } from '@/lib/auth/session'

export default function IndexPage() {
  const router = useRouter()
  const auth = useAuthSession()

  useEffect(() => {
    if (!auth.hydrated) return
    router.replace(auth.session?.accessToken ? '/dashboard' : '/login')
  }, [auth.hydrated, auth.session?.accessToken, router])

  return (
    <div className="flex min-h-svh items-center justify-center bg-background">
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
    </div>
  )
}
