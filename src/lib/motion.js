import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { Flip } from 'gsap/Flip'
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin'
gsap.registerPlugin(ScrollTrigger, SplitText, Flip, ScrambleTextPlugin)
gsap.defaults({ ease: 'expo.out', duration: 1 })
export { gsap, ScrollTrigger, SplitText, Flip }

export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Lines settle out of a soft blur. The only place blur is animated. */
export function blurIn(el, vars = {}) {
  const split = SplitText.create(el, { type: 'lines', aria: 'none' })
  return gsap.from(split.lines, { autoAlpha: 0, y: 18, filter: 'blur(14px)', duration: 1.15, stagger: 0.12, onComplete: () => split.revert(), ...vars })
}
/** Two fingers come in, meet, and settle with a little squeeze. */
export function linkUp(root, { from = 130, ...vars } = {}) {
  const pim = root.querySelectorAll('.pim'), pom = root.querySelectorAll('.pom')
  return gsap.timeline(vars)
    .fromTo(pim, { xPercent: -from, yPercent: from * 0.12, rotation: 3 }, { xPercent: -26, yPercent: 0, rotation: 0, duration: 1.25, ease: 'power3.out' }, 0)
    .fromTo(pom, { xPercent: from, yPercent: -from * 0.12, rotation: 3 }, { xPercent: 26, yPercent: 0, rotation: 0, duration: 1.25, ease: 'power3.out' }, 0.08)
    .to(pim, { xPercent: 0, duration: 0.5, ease: 'power2.in' }, '>-0.05')
    .to(pom, { xPercent: 0, duration: 0.5, ease: 'power2.in' }, '<')
    .addLabel('linked')
    .to(pim, { xPercent: -2.4, duration: 0.16, ease: 'sine.out' })
    .to(pom, { xPercent: 2.4, duration: 0.16, ease: 'sine.out' }, '<')
    .to([...pim, ...pom], { xPercent: 0, duration: 0.8, ease: 'elastic.out(1, .5)' })
}
export const shine = (root, vars) => gsap.fromTo(root.querySelectorAll('.shine'), { xPercent: -200 }, { xPercent: 460, duration: 1.8, ease: 'power2.inOut', stagger: 0.12, ...vars })
