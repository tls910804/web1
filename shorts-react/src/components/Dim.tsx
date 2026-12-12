import { useLayoutEffect, useRef, type ComponentPropsWithoutRef } from 'react';

/** 팝업 뒤 어두운 배경. 제자리에서 밝기만 바뀌며 나타나고, 닫히면 빈 배경을 잠깐 남겨 서서히 사라져요 (움직임은 styles.css의 .dim-bg) */
export function Dim({ className, ...rest }: ComponentPropsWithoutRef<'div'>) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    return () => {
      const parent = el.parentElement, ghost = el.cloneNode(false) as HTMLElement;
      // 정말 화면에서 빠졌을 때만 (개발 모드는 정리 함수를 한 번 더 불러 봐요)
      queueMicrotask(() => {
        if (el.isConnected || !parent?.isConnected) return;
        for (const a of ['role', 'aria-label']) ghost.removeAttribute(a);
        ghost.setAttribute('aria-hidden', 'true');
        ghost.classList.add('bye');
        parent.append(ghost);
        setTimeout(() => ghost.remove(), 200);
      });
    };
  }, []);
  return <div ref={ref} className={`dim-bg ${className}`} {...rest} />;
}
