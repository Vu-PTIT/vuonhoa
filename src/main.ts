import './ui/style.css'
import { game } from './game'
async function openGarden() {
  const garden = document.querySelector<HTMLImageElement>('#start .garden')!
  await garden.decode().catch(() => {})
  await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  await game()
}
openGarden().catch((e) => {
  console.error(e)
  document.querySelector('#start small')!.textContent =
    'Không thể mở tiệm. Vui lòng dùng trình duyệt có WebGL 2 và tải lại trang.'
})
