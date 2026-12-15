export const PAGE_SIZE = 30

// Supabase ek request me max 1000 rows deta hai, isliye chunks me sab rows laate hain
export async function fetchAll(makeQuery) {
  const step = 1000
  const all = []
  for (let start = 0; ; start += step) {
    const { data, error } = await makeQuery().range(start, start + step - 1)
    if (error) throw error
    all.push(...data)
    if (data.length < step) break
  }
  return all
}