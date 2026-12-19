type Activity = 'cut' | 'water' | 'feed' | 'greet'
interface Errand {
  who: string
  look: number
  request: string
  action: Activity
  flower?: string
  goal: number
  reward: number
}

const errands: Errand[] = [
  {
    who: 'Chị Mận',
    look: 0,
    action: 'cut',
    flower: 'rose',
    goal: 2,
    reward: 20,
    request: 'Em tỉa giúp chị hai cành hồng cho khóm thoáng hơn nhé. Cứ giữ hoa để cắm ở tiệm.',
  },
  {
    who: 'Ông Lâm',
    look: 1,
    action: 'water',
    goal: 2,
    reward: 28,
    request: 'Đất khô rồi. Cháu múc nước giếng rồi tưới hai lượt cho những khóm vừa cắt nhé.',
  },
  {
    who: 'Em Bông',
    look: 4,
    action: 'greet',
    goal: 1,
    reward: 15,
    request:
      'Em nghe tiếng chân trong cỏ. Anh chị thử đến gần một bạn nhỏ trong vườn rồi chào giúp em nhé!',
  },
  {
    who: 'Chị Mận',
    look: 0,
    action: 'cut',
    flower: 'sun',
    goal: 3,
    reward: 25,
    request:
      'Khóm hướng dương đang trĩu bông. Cắt giúp chị ba cành nhé, hoa hái được em mang về tiệm luôn.',
  },
  {
    who: 'Ông Lâm',
    look: 1,
    action: 'feed',
    goal: 1,
    reward: 22,
    request: 'Cháu bón phân cho một khóm vừa tưới nhé. Cắt một cành trước nếu khóm vẫn đang nở rộ.',
  },
  {
    who: 'Em Bông',
    look: 4,
    action: 'cut',
    flower: 'daisy',
    goal: 2,
    reward: 20,
    request: 'Mình cùng tập hái cúc nhé! Hái hai cành thôi, để lại mấy bông cho ong ghé chơi.',
  },
]

export type ErrandState = { index: number; active: boolean; progress: number }
export const newErrand = (): ErrandState => ({ index: 0, active: false, progress: 0 })
export const currentErrand = (e: ErrandState) => errands[e.index % errands.length]
export function recordAction(e: ErrandState, action: string, flower?: string) {
  const task = currentErrand(e)
  if (
    !e.active ||
    task.action !== action ||
    (task.flower && task.flower !== flower) ||
    e.progress >= task.goal
  )
    return false
  e.progress++
  return true
}

export function claimReward(e: ErrandState) {
  const { goal, reward } = currentErrand(e)
  if (!e.active || e.progress < goal) return 0
  e.index++
  e.progress = 0
  e.active = false
  return reward
}
