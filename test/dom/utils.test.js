import { test, ok, near, html } from './assert.js'
import { onScreen, screenPosition } from '/src/utils.js'

test('onScreen and screenPosition', stage => {
  const top = html(stage, '<div style="position:absolute;top:0;height:100px;width:10px"></div>')
  ok(onScreen(top, 0.5))
  near(screenPosition(top), 0, 0.01)
  stage.insertAdjacentHTML('beforeend', '<div style="position:absolute;top:550px;height:100px;width:10px"></div>')
  const half = stage.lastElementChild
  ok(onScreen(half)); ok(!onScreen(half, 0.6))
})
