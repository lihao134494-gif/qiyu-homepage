import React, { useState } from "react";
import { cn } from "@/lib/utils";

interface ProgressiveImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  wrapperClassName?: string;
}

/**
 * 柔和渐进式图片加载：未加载时呈现低对比度骨架，加载完成平滑淡入。
 */
export function ProgressiveImage({
  className,
  wrapperClassName,
  onLoad,
  ...props
}: ProgressiveImageProps) {
  const [loaded, setLoaded] = useState(false);

  return (
    <div className={cn("relative overflow-hidden bg-surface-subtle", wrapperClassName)}>
      {!loaded && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 animate-pulse bg-surface-subtle"
        />
      )}
      <img
        {...props}
        onLoad={(e) => {
          setLoaded(true);
          onLoad?.(e);
        }}
        className={cn(
          "block w-full transition-all duration-500 ease-out",
          loaded ? "opacity-100 blur-0" : "opacity-0 blur-[6px]",
          className
        )}
      />
    </div>
  );
}
