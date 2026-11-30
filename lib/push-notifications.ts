import { and, eq, inArray } from 'drizzle-orm'
import { db } from '@/lib/db'
import { pushSubscriptions } from '@/lib/db/schema'
import { sendWebPush } from '@/lib/web-push'

export async function sendPushToUsers(floorId: string, userIds: string[], title: string, body: string, url = '/') {
  if (!userIds.length || !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) return
  try {
    const subscriptions = await db.select().from(pushSubscriptions).where(and(
      eq(pushSubscriptions.floorId, floorId),
      inArray(pushSubscriptions.userId, [...new Set(userIds)]),
    ))
    await Promise.all(subscriptions.map(async (subscription) => {
      try {
        const response = await sendWebPush(subscription, JSON.stringify({ title, body, url, tag: `evento-${Date.now()}` }))
        if (response.status === 404 || response.status === 410) {
          await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, subscription.id))
        }
      } catch {
        // Push delivery is best effort; it must not undo the saved action.
      }
    }))
  } catch {
    // Push delivery is best effort; it must not undo the saved action.
  }
}
