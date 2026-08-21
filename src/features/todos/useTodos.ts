import { useCallback, useEffect, useState } from 'react'
import { requireSupabase } from '@/lib/supabase'
import type { Todo } from '@/types/db'

export function useTodos(userId: string) {
  const [todos, setTodos] = useState<Todo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    const { data, error } = await requireSupabase()
      .from('todos')
      .select('*')
      .eq('user_id', userId)
      .order('done', { ascending: true })
      .order('due_date', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: true })

    if (error) setError(error.message)
    else {
      setTodos((data ?? []) as Todo[])
      setError(null)
    }
    setLoading(false)
  }, [userId])

  useEffect(() => {
    void reload()
  }, [reload])

  const addTodo = useCallback(
    async (title: string, dueDate: string | null) => {
      const { error } = await requireSupabase()
        .from('todos')
        .insert({ user_id: userId, title, due_date: dueDate })
      if (error) throw new Error(error.message)
      await reload()
    },
    [userId, reload],
  )

  const toggleTodo = useCallback(
    async (todo: Todo) => {
      // 체크는 즉시 반영하고 실패하면 되돌린다. 왕복을 기다리면 클릭이 굼떠 보인다.
      setTodos((prev) =>
        prev.map((t) => (t.id === todo.id ? { ...t, done: !t.done } : t)),
      )
      const { error } = await requireSupabase()
        .from('todos')
        .update({ done: !todo.done })
        .eq('id', todo.id)
      if (error) {
        setError(error.message)
        await reload()
      }
    },
    [reload],
  )

  const removeTodo = useCallback(
    async (todo: Todo) => {
      setTodos((prev) => prev.filter((t) => t.id !== todo.id))
      const { error } = await requireSupabase()
        .from('todos')
        .delete()
        .eq('id', todo.id)
      if (error) {
        setError(error.message)
        await reload()
      }
    },
    [reload],
  )

  return { todos, loading, error, reload, addTodo, toggleTodo, removeTodo }
}
