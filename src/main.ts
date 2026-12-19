import './ui/style.css'
import { game } from './game'
game().catch((e) => {
  console.error(e)
  document.querySelector('#start')!.textContent =
    'Không thể mở tiệm. Vui lòng dùng trình duyệt có WebGL 2 và tải lại trang.'
})
