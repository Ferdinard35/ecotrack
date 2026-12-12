import type { ReactNode } from 'react'
import { Contours, Sprig, Waves } from '../../components/Decor'
import { EDGE, ScreenEdges } from '../../components/ScreenEdges'

export function AuthShell({ top, children }: { top: ReactNode; children: ReactNode }) {
  return (
    <div className="band relative flex min-h-dvh flex-col lg:grid lg:grid-cols-[1.05fr_1fr]">
      <ScreenEdges top={EDGE.band} bottom={EDGE.card} className="lg:hidden" />
      <div className="relative overflow-hidden lg:flex lg:items-center">
        <Contours cx={330} cy={40} rings={7} gap={30} seed={1.2} />
        <Contours cx={10} cy={290} rings={5} gap={30} seed={2.4} color="#52C294" opacity={0.16} />
        <svg aria-hidden="true" viewBox="0 0 390 330" preserveAspectRatio="xMaxYMin slice" className="pointer-events-none absolute inset-0 size-full opacity-30">
          <Sprig x={250} y={10} rotate={20} scale={1.55} />
          <Sprig x={310} y={90} rotate={-25} scale={1.2} />
          <Sprig x={20} y={170} rotate={-30} scale={1.1} />
          <Sprig x={340} y={210} rotate={10} scale={1.8} />
        </svg>
        <div className="lg:hidden">
          <Waves />
        </div>
        <div className="relative mx-auto w-full max-w-md px-6 pt-[max(3.25rem,env(safe-area-inset-top))] pb-16 lg:max-w-lg lg:py-20">
          {top}
        </div>
      </div>

      <div className="relative -mt-7 flex flex-1 flex-col rounded-t-[28px] bg-gradient-to-b from-white via-paper to-mint-50 shadow-[0_-12px_32px_rgb(0_0_0/0.25)] lg:mt-0 lg:items-center lg:justify-center lg:rounded-none lg:rounded-l-[36px]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
          <Contours cx={360} cy={50} rings={7} gap={30} seed={4} color="#21865B" opacity={0.12} />
        </div>
        <div className="relative mx-auto flex w-full max-w-md flex-1 animate-rise flex-col px-6 pt-8 pb-[max(1.75rem,env(safe-area-inset-bottom))] lg:flex-none lg:py-12">
          {children}
        </div>
      </div>
    </div>
  )
}
