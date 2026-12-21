/** 卡片上的缩略棋盘，只作展示 */
export function MiniBoard({ puzzle, cells }: { puzzle: string; cells: number[] }) {
  return (
    <div
      aria-hidden
      className="grid size-full grid-cols-9 grid-rows-9 overflow-hidden rounded-[8px] bg-[#f6f4ff]"
    >
      {cells.map((n, i) => (
        <span
          key={i}
          className="grid min-h-0 min-w-0 place-items-center font-display text-[8.5px] font-bold leading-none"
          style={{
            color: puzzle[i] === '0' ? '#7a5bf0' : '#2a2350',
            boxShadow: `inset ${i % 9 === 0 ? 0 : i % 3 ? 0.5 : 1}px ${i < 9 ? 0 : Math.floor(i / 9) % 3 ? 0.5 : 1}px 0 ${'#2a235040'}`,
          }}
        >
          {n || ''}
        </span>
      ))}
    </div>
  );
}
