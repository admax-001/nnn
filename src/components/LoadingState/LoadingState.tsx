export function FeedSkeleton() {
  const heights = ['aspect-[4/3]', 'aspect-[3/4]', 'aspect-square', 'aspect-[4/3]', 'aspect-[3/4]', 'aspect-[4/3]'];
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4" aria-label="正在加载事件">
      {heights.map((aspect, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-2xl border border-[#F0F0F0] bg-white"
        >
          <div className={`peanut-skeleton w-full ${aspect}`} />
          <div className="space-y-2.5 p-3">
            <div className="peanut-skeleton h-4 w-11/12 rounded-md" />
            <div className="peanut-skeleton h-3.5 w-3/4 rounded-md" />
            <div className="peanut-skeleton h-3 w-1/2 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="space-y-4">
      <div className="peanut-skeleton aspect-[16/9] w-full rounded-2xl" />
      <div className="peanut-skeleton h-7 w-4/5 rounded-lg" />
      <div className="peanut-skeleton h-4 w-full rounded-md" />
      <div className="peanut-skeleton h-4 w-2/3 rounded-md" />
    </div>
  );
}
