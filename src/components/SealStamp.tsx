import type { SealMark } from '../types/exhibition';

interface SealStampProps {
  seal: SealMark;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<SealStampProps['size']>, string> = {
  sm: 'text-[10px] leading-[1.08] px-[4px] py-[4px]',
  md: 'text-[12px] leading-[1.08] px-[5px] py-[5px]',
  lg: 'text-[14px] leading-[1.1] px-[6px] py-[6px]',
};

/**
 * Traditional Chinese square/rectangular seal stamp rendered in vertical
 * right-to-left column order for 2, 3, or 4 characters.
 */
export function SealStamp({ seal, size = 'md', className = '' }: SealStampProps) {
  const chars = Array.from(seal.text).slice(0, 4);
  const isZhuwen = seal.style === 'zhuwen';
  const isSquareFour = chars.length === 4 && seal.shape !== 'rectangle';

  const baseTone = isZhuwen
    ? 'border-[1.5px] border-[#A83A2F] text-[#A83A2F] bg-transparent'
    : 'border border-[#A83A2F] bg-[#A83A2F] text-[#F7F2E8]';

  return (
    <span
      data-testid="seal-stamp"
      data-seal-style={seal.style}
      aria-label={`印章：${seal.text}`}
      style={{ writingMode: 'horizontal-tb' }}
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-[2px] font-serif-poem font-semibold tracking-normal opacity-90 ${baseTone} ${SIZE_CLASSES[size]} ${className}`}
    >
      {isSquareFour ? (
        // 4-char Chinese seal reads top-to-bottom, right column first then left column
        <span className="grid grid-cols-2 gap-x-[2px] gap-y-[1px] text-center">
          <span>{chars[2]}</span>
          <span>{chars[0]}</span>
          <span>{chars[3]}</span>
          <span>{chars[1]}</span>
        </span>
      ) : (
        <span className="writing-vertical-rl tracking-[0.06em]">{chars.join('')}</span>
      )}
    </span>
  );
}
