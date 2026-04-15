'use server'

import { db } from '@/lib/db'
import { revalidatePath } from 'next/cache'

export async function closeIncident(id: string) {
  try {
    await db.query(
      `UPDATE incidents SET status = 'resolved' WHERE id = $1`,
      [id]
    )
    revalidatePath('/incidents')
  } catch (error) {
    console.error('Failed to close incident:', error)
  }
}
