import { DayPicker } from '@daypicker/react';
import { vi } from '@daypicker/react/locale';
import { useEffect, useRef, type CSSProperties } from 'react';
import '@daypicker/react/style.css';

import { Button, theme } from '@/components/auth-ui';
import type { DateCalendarProps } from './date-calendar';

export function DateCalendar({
  label, selected, date, minDate, maxDate, onSelect, onClose,
}: DateCalendarProps) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label={`Chọn ngày: ${label}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') event.preventDefault();
      }}
      onKeyUp={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          onClose();
        }
      }}
      onClick={(event) => {
        if (event.target === dialog.current) onClose();
      }}
      style={{
        maxWidth: 'calc(100vw - 24px)',
        maxHeight: 'calc(100dvh - 24px)',
        boxSizing: 'border-box',
        border: `1px solid ${theme.color.border}`,
        borderRadius: theme.radius.lg,
        backgroundColor: theme.color.surface,
        color: theme.color.text,
        fontFamily: 'system-ui, sans-serif',
        fontSize: theme.font.body,
        padding: 0,
      }}
    >
      <div style={{ padding: theme.space.medium }}>
        <DayPicker
          mode="single"
          required
          locale={vi}
          captionLayout="dropdown"
          navLayout="around"
          autoFocus
          defaultMonth={date}
          selected={selected ? date : undefined}
          startMonth={minDate}
          endMonth={maxDate}
          disabled={{ before: minDate, after: maxDate }}
          labels={{
            labelMonthDropdown: () => 'Chọn tháng',
            labelYearDropdown: () => 'Chọn năm',
            labelPrevious: () => 'Tháng trước',
            labelNext: () => 'Tháng sau',
          }}
          style={{
            '--rdp-accent-color': theme.color.primary,
            '--rdp-accent-background-color': theme.color.primarySoft,
            '--rdp-day-width': 'clamp(30px, 10vw, 44px)',
            '--rdp-day_button-width': 'clamp(28px, 9.5vw, 42px)',
            marginBottom: theme.space.small,
          } as CSSProperties}
          onSelect={onSelect}
        />
        <Button title="Đóng lịch" secondary onPress={onClose} />
      </div>
    </dialog>
  );
}
