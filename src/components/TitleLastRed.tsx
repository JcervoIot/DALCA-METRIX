import React from 'react';

type Props = {
  text: string;
  className?: string;
};

export default function TitleLastRed({ text, className = '' }: Props) {
  const safe = String(text || '').trim();
  if (!safe) return <h2 className={className} />;

  const parts = safe.split(/\s+/);
  const last = parts.pop() || '';
  const first = parts.join(' ');

  return (
    <h2 className={className}>
      {first && <>{first} </>}
      <span className="text-dalca-red">{last}</span>
    </h2>
  );
}
import React from 'react';

type Props = {
  text: string;
  className?: string;
};

export default function TitleLastRed({ text, className = '' }: Props) {
  const safe = String(text || '').trim();
  if (!safe) return <h2 className={className} />;

  const parts = safe.split(/\s+/);
  const last = parts.pop() || '';
  const first = parts.join(' ');

  return (
    <h2 className={className}>
      {first && <>{first} </>}
      <span className="text-dalca-red">{last}</span>
    </h2>
  );
}
