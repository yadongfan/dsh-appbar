/** Inline icons drawn in the host's 1.7px outline language and inheriting ink color. */

function Svg({ size = 16, children, viewBox = '0 0 24 24', fill = 'none', ...rest }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={viewBox}
      fill={fill}
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

export function MoreIcon({ size = 16 }) {
  return (
    <Svg size={size}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
      <path d="M17 13.5v7M13.5 17h7" />
    </Svg>
  );
}

export function FolderIcon({ size = 16 }) {
  return (
    <Svg size={size}>
      <path d="M3.5 7.2a1.7 1.7 0 0 1 1.7-1.7h4.1l1.9 2h7.6a1.7 1.7 0 0 1 1.7 1.7v7.6a1.7 1.7 0 0 1-1.7 1.7H5.2a1.7 1.7 0 0 1-1.7-1.7V7.2Z" />
    </Svg>
  );
}

export function PinIcon({ size = 16, filled = false }) {
  return (
    <Svg size={size} fill={filled ? 'currentColor' : 'none'}>
      <path
        d="M12 17v5"
        fill="none"
      />
      <path
        d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"
        fill={filled ? 'currentColor' : 'none'}
        fillOpacity={filled ? 0.16 : 1}
      />
    </Svg>
  );
}

export function PlusIcon({ size = 16 }) {
  return <Svg size={size}><path d="M12 5v14M5 12h14" /></Svg>;
}

export function XIcon({ size = 16 }) {
  return <Svg size={size}><path d="M6 6l12 12M18 6L6 18" /></Svg>;
}

export function CheckIcon({ size = 14 }) {
  return <Svg size={size}><path d="M5 12.5l4.2 4.2L19 7" /></Svg>;
}

export function PencilIcon({ size = 14 }) {
  return (
    <Svg size={size}>
      <path d="M4 20l4.2-1 10.2-10.2a2.1 2.1 0 0 0-3-3L5.2 16 4 20Z" />
      <path d="M13.8 7.2l3 3" />
    </Svg>
  );
}

export function TrashIcon({ size = 14 }) {
  return (
    <Svg size={size}>
      <path d="M4 7h16M9.5 7V4.8h5V7M6.2 7l.8 12.2h10l.8-12.2" />
      <path d="M10 11v4.5M14 11v4.5" />
    </Svg>
  );
}

export function SearchIcon({ size = 15 }) {
  return (
    <Svg size={size}>
      <circle cx="10.8" cy="10.8" r="6.3" />
      <path d="M15.5 15.5L20 20" />
    </Svg>
  );
}

export function GripIcon({ size = 14 }) {
  return (
    <Svg size={size} fill="currentColor" stroke="none">
      <circle cx="8.5" cy="6.5" r="1.25" />
      <circle cx="15.5" cy="6.5" r="1.25" />
      <circle cx="8.5" cy="12" r="1.25" />
      <circle cx="15.5" cy="12" r="1.25" />
      <circle cx="8.5" cy="17.5" r="1.25" />
      <circle cx="15.5" cy="17.5" r="1.25" />
    </Svg>
  );
}

export function ChevronDownIcon({ size = 12 }) {
  return <Svg size={size}><path d="M6 9l6 6 6-6" /></Svg>;
}

export function ChevronLeftIcon({ size = 14 }) {
  return <Svg size={size}><path d="M15 6l-6 6 6 6" /></Svg>;
}

export function ChevronRightIcon({ size = 14 }) {
  return <Svg size={size}><path d="M9 6l6 6-6 6" /></Svg>;
}

export function AlertIcon({ size = 14 }) {
  return (
    <Svg size={size}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5.2M12 16.3v.2" />
    </Svg>
  );
}

export function ResetIcon({ size = 14 }) {
  return (
    <Svg size={size}>
      <path d="M4.5 9.5A8 8 0 1 1 4 14" />
      <path d="M4.5 4.5v5h5" />
    </Svg>
  );
}
