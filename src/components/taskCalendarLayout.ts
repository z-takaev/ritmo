export function taskCalendarLayout(
  availableHeight: number,
  toolbarHeight: number,
  weekdaysHeight: number,
  weekCount: number,
  fontScale: number,
) {
  const rowGap = 3;
  const lineHeight = 14 * fontScale + 1;
  const dateArea = 28;
  const minimumRowHeight = Math.max(80, Math.ceil(dateArea + lineHeight * 2));
  const gridHeight =
    availableHeight > 0
      ? availableHeight -
        toolbarHeight -
        weekdaysHeight -
        8 -
        rowGap * (weekCount - 1)
      : weekCount * 100;
  const rowHeight = Math.max(
    minimumRowHeight,
    Math.floor(gridHeight / weekCount),
  );
  return {
    rowHeight,
    taskLimit: Math.max(1, Math.floor((rowHeight - dateArea) / lineHeight)),
    overflowTaskLimit: Math.max(
      1,
      Math.floor((rowHeight - dateArea - 14 * fontScale) / lineHeight),
    ),
  };
}
