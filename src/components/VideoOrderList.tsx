import { DragEvent, useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical } from 'lucide-react';
import { PortfolioVideo } from '../types/video';
import { VideoThumbnail } from './VideoThumbnail';

interface VideoOrderListProps {
  videos: PortfolioVideo[];
  onMove: (id: string, direction: 'up' | 'down') => void;
  onReorderById: (sourceId: string, targetId: string) => void;
  onToggleStatus: (id: string) => void;
}

export function VideoOrderList({
  videos,
  onMove,
  onReorderById,
  onToggleStatus,
}: VideoOrderListProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const visibleOnly = videos.filter((v) => v.status === 'visible');

  function handleDragStart(event: DragEvent<HTMLDivElement>, id: string) {
    setDraggingId(id);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', id);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>, id: string) {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    if (dragOverId !== id) setDragOverId(id);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>, targetId: string) {
    event.preventDefault();
    const sourceId = draggingId || event.dataTransfer.getData('text/plain');
    if (sourceId && sourceId !== targetId) {
      onReorderById(sourceId, targetId);
    }
    setDraggingId(null);
    setDragOverId(null);
  }

  function handleDragEnd() {
    setDraggingId(null);
    setDragOverId(null);
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-5 gap-6 items-start">
      {/* Reorderable full list */}
      <div className="xl:col-span-3 bg-[#0D1017] border border-[#1E2636] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1E2636] flex items-center justify-between gap-4">
          <div>
            <h2
              className="text-sm font-semibold text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Sequence Order
            </h2>
            <p className="text-xs text-[#8B95A7] mt-0.5">
              Drag rows on desktop or use arrows on mobile to change display order.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#8B95A7] whitespace-nowrap shrink-0">
            {videos.length} items
          </span>
        </div>

        {videos.length === 0 ? (
          <div className="px-5 py-12 text-center text-sm text-[#8B95A7]">
            No videos yet. Add a video to arrange your portfolio order.
          </div>
        ) : (
          <div className="divide-y divide-[#1E2636]">
            {videos.map((video, index) => {
              const isFirst = index === 0;
              const isLast = index === videos.length - 1;
              const isHidden = video.status === 'hidden';
              const isDragging = draggingId === video.id;
              const isOver = dragOverId === video.id && draggingId !== video.id;

              return (
                <div
                  key={video.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, video.id)}
                  onDragOver={(e) => handleDragOver(e, video.id)}
                  onDragLeave={() => setDragOverId(null)}
                  onDrop={(e) => handleDrop(e, video.id)}
                  onDragEnd={handleDragEnd}
                  className={`px-4 py-3 flex items-center gap-3 transition-colors ${
                    isDragging ? 'opacity-50 bg-[#121722]' : 'hover:bg-[#121722]/60'
                  } ${isOver ? 'ring-1 ring-inset ring-[#2F7BFF]' : ''}`}
                >
                  <span
                    className="hidden sm:flex items-center justify-center w-6 h-8 text-[#5C6678] cursor-grab active:cursor-grabbing shrink-0"
                    aria-hidden="true"
                  >
                    <GripVertical className="w-4 h-4" />
                  </span>

                  <span className="w-6 text-xs font-mono tabular-nums text-[#8B95A7] shrink-0">
                    {String(index + 1).padStart(2, '0')}
                  </span>

                  <VideoThumbnail
                    title={video.title}
                    videoUrl={video.videoUrl}
                    thumbnailUrl={video.thumbnailUrl}
                    className="w-16 h-10 hidden sm:flex"
                  />

                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-medium truncate ${
                        isHidden ? 'text-[#8B95A7]' : 'text-white'
                      }`}
                    >
                      {video.title}
                    </p>
                    <p className="text-xs text-[#8B95A7] truncate">
                      {video.category} · {isHidden ? 'Hidden' : 'Visible'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleStatus(video.id)}
                      aria-label={isHidden ? `Show ${video.title}` : `Hide ${video.title}`}
                      className="w-9 h-9 flex items-center justify-center rounded-lg border border-[#1E2636] text-[#8B95A7] hover:text-white hover:bg-[#1A2130] transition-colors cursor-pointer"
                    >
                      {isHidden ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      disabled={isFirst}
                      onClick={() => onMove(video.id, 'up')}
                      aria-label={`Move ${video.title} up`}
                      className="w-9 h-9 flex items-center justify-center rounded-lg border border-[#1E2636] text-[#8B95A7] hover:text-white hover:bg-[#1A2130] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={isLast}
                      onClick={() => onMove(video.id, 'down')}
                      aria-label={`Move ${video.title} down`}
                      className="w-9 h-9 flex items-center justify-center rounded-lg border border-[#1E2636] text-[#8B95A7] hover:text-white hover:bg-[#1A2130] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Live Public Order Preview */}
      <div className="xl:col-span-2 bg-[#0D1017] border border-[#1E2636] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1E2636] flex items-center justify-between gap-4">
          <div>
            <h2
              className="text-sm font-semibold text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Public Grid Preview
            </h2>
            <p className="text-xs text-[#8B95A7] mt-0.5">
              Only videos marked Visible appear on the live portfolio.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#2F7BFF] whitespace-nowrap shrink-0">
            {visibleOnly.length} shown
          </span>
        </div>

        <div className="p-4">
          {visibleOnly.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#8B95A7]">
              All videos are currently hidden from the public portfolio.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {visibleOnly.map((video, idx) => (
                <div
                  key={video.id}
                  className="rounded-lg border border-[#1E2636] bg-[#06070A] overflow-hidden"
                >
                  <VideoThumbnail
                    title={video.title}
                    videoUrl={video.videoUrl}
                    thumbnailUrl={video.thumbnailUrl}
                    className="w-full h-20 rounded-none border-0"
                  />
                  <div className="px-2.5 py-2">
                    <p className="text-[11px] font-mono tabular-nums text-[#8B95A7]">
                      {String(idx + 1).padStart(2, '0')} · {video.category}
                    </p>
                    <p className="text-xs font-medium text-white truncate mt-0.5">
                      {video.title}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
