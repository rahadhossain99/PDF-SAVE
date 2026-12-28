import React from 'react';
import { SubjectIconKey } from '../../types';

interface IconProps {
  size?: number;
  filled?: boolean;
  className?: string;
}

const baseProps = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className,
  style: { flexShrink: 0 },
  'aria-hidden': true as const
});

export const IconLibrary: React.FC<IconProps> = ({ size = 22, filled, className }) => (
  <svg {...baseProps(size, className)}>
    <path
      d="M4 18.2V5.8A1.8 1.8 0 0 1 5.8 4H12v16H5.8A1.8 1.8 0 0 1 4 18.2Z"
      fill={filled ? 'currentColor' : 'none'}
      fillOpacity={filled ? 0.22 : 0}
    />
    <path
      d="M20 18.2V5.8A1.8 1.8 0 0 0 18.2 4H12v16h6.2a1.8 1.8 0 0 0 1.8-1.8Z"
      fill={filled ? 'currentColor' : 'none'}
      fillOpacity={filled ? 0.14 : 0}
    />
  </svg>
);

export const IconSearch: React.FC<IconProps> = ({ size = 22, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.8-3.8" />
  </svg>
);

export const IconBookmark: React.FC<IconProps> = ({ size = 22, filled, className }) => (
  <svg {...baseProps(size, className)}>
    <path
      d="M6 4.6A1.6 1.6 0 0 1 7.6 3h8.8A1.6 1.6 0 0 1 18 4.6V21l-6-3.8L6 21V4.6Z"
      fill={filled ? 'currentColor' : 'none'}
    />
  </svg>
);

export const IconStar: React.FC<IconProps> = ({ size = 20, filled, className }) => (
  <svg {...baseProps(size, className)}>
    <path
      d="m12 3.2 2.65 5.38 5.94.86-4.3 4.19 1.02 5.91L12 16.75 6.69 19.54l1.02-5.91-4.3-4.19 5.94-.86L12 3.2Z"
      fill={filled ? 'currentColor' : 'none'}
    />
  </svg>
);

export const IconSettings: React.FC<IconProps> = ({ size = 22, filled, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="3.2" fill={filled ? 'currentColor' : 'none'} />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
  </svg>
);

export const IconUploadPdf: React.FC<IconProps> = ({ size = 22, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 16V4" />
    <path d="m7.5 8.5 4.5-4.5 4.5 4.5" />
    <path d="M4 16.5v2A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5v-2" />
  </svg>
);

export const IconPdfFile: React.FC<IconProps> = ({ size = 22, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" />
    <path d="M14 3v5h5" />
    <path d="M9 13h6" />
    <path d="M9 16.5h4" />
  </svg>
);

export const IconGoogleDrive: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    style={{ flexShrink: 0 }}
    aria-hidden="true"
  >
    <path d="M8.5 3.5h7l6.2 10.8h-7L8.5 3.5Z" fill="#FFBA00" />
    <path d="M2.3 14.3 8.5 3.5 12 9.6 5.8 20.4l-3.5-6.1Z" fill="#00AC47" />
    <path d="M5.8 20.4 9.3 14.3h12.4l-3.5 6.1H5.8Z" fill="#2684FC" />
  </svg>
);

export const IconYouTube: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    style={{ flexShrink: 0 }}
    aria-hidden="true"
  >
    <rect x="2" y="4.8" width="20" height="14.4" rx="4.2" fill="#FF0000" />
    <path d="M10 9.1 15.6 12 10 14.9V9.1Z" fill="#FFFFFF" />
  </svg>
);

export const IconLink: React.FC<IconProps> = ({ size = 19, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M10 13a5 5 0 0 0 7.54.54l2.4-2.4a5 5 0 0 0-7.07-7.07l-1.38 1.38" />
    <path d="M14 11a5 5 0 0 0-7.54-.54l-2.4 2.4a5 5 0 0 0 7.07 7.07l1.37-1.38" />
  </svg>
);

export const IconOpenExternal: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M14 4h6v6" />
    <path d="M10 14 20 4" />
    <path d="M19 14v4.2A1.8 1.8 0 0 1 17.2 20H5.8A1.8 1.8 0 0 1 4 18.2V6.8A1.8 1.8 0 0 1 5.8 5H10" />
  </svg>
);

export const IconDownload: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 4v11" />
    <path d="m7.5 11.5 4.5 4.5 4.5-4.5" />
    <path d="M4 19h16" />
  </svg>
);

export const IconEye: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M2.5 12S6.2 5.5 12 5.5 21.5 12 21.5 12 17.8 18.5 12 18.5 2.5 12 2.5 12Z" />
    <circle cx="12" cy="12" r="2.8" />
  </svg>
);

export const IconClose: React.FC<IconProps> = ({ size = 22, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </svg>
);

export const IconChevronDown: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="m6 9 6 6 6-6" />
  </svg>
);

export const IconChevronRight: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="m9 6 6 6-6 6" />
  </svg>
);

export const IconPlus: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </svg>
);

export const IconCheck: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);

export const IconTrash: React.FC<IconProps> = ({ size = 19, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4 7h16" />
    <path d="M10 11v6" />
    <path d="M14 11v6" />
    <path d="M6 7l1 12.2A1.8 1.8 0 0 0 8.8 21h6.4a1.8 1.8 0 0 0 1.8-1.8L18 7" />
    <path d="M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7" />
  </svg>
);

export const IconEdit: React.FC<IconProps> = ({ size = 19, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5Z" />
  </svg>
);

export const IconInstallApp: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
    <path d="M12 7.5v6.5" />
    <path d="m9.5 11.5 2.5 2.5 2.5-2.5" />
    <path d="M10 18h4" />
  </svg>
);

export const IconSun: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6" />
  </svg>
);

export const IconMoon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a6.8 6.8 0 0 0 11 11Z" />
  </svg>
);

export const IconGrid: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
    <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
    <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
    <rect x="13.5" y="13.5" width="7" height="7" rx="2" />
  </svg>
);

export const IconShare: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="18" cy="5.5" r="2.5" />
    <circle cx="6" cy="12" r="2.5" />
    <circle cx="18" cy="18.5" r="2.5" />
    <path d="m8.2 10.8 7.5-4.1" />
    <path d="m8.2 13.2 7.5 4.1" />
  </svg>
);

export const SubjectIcon: React.FC<{ iconKey: SubjectIconKey; size?: number }> = ({
  iconKey,
  size = 18
}) => {
  switch (iconKey) {
    case 'leaf-cell':
      return (
        <svg {...baseProps(size)}>
          <path d="M19 5c-7 0-12 4.5-12 11.5 0 1.2.2 2 .5 2.5 6.5 0 11.5-4.8 11.5-14Z" />
          <path d="M5 19c2.5-3.2 5.8-6 10-8.5" />
        </svg>
      );
    case 'dna-helix':
      return (
        <svg {...baseProps(size)}>
          <path d="M7 3c0 5 10 5 10 10s-10 5-10 8" />
          <path d="M17 3c0 5-10 5-10 10s10 5 10 8" />
          <path d="M8.5 7h7M8.5 17h7" />
        </svg>
      );
    case 'atom-orbit':
      return (
        <svg {...baseProps(size)}>
          <circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none" />
          <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(35 12 12)" />
          <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(-35 12 12)" />
        </svg>
      );
    case 'wave-bolt':
      return (
        <svg {...baseProps(size)}>
          <path d="M13 2.5 5.5 13h5.8L10.5 21.5 18.5 11h-5.8L13 2.5Z" />
        </svg>
      );
    case 'sigma-matrix':
      return (
        <svg {...baseProps(size)}>
          <path d="M17.5 5H7l5.5 7L7 19h10.5" />
        </svg>
      );
    case 'integral-curve':
      return (
        <svg {...baseProps(size)}>
          <path d="M15.5 4.2c-1.8-.4-3 .8-3.3 3.2l-1.4 9.2c-.3 2.4-1.5 3.6-3.3 3.2" />
          <path d="M16 14.5h4.5M18.25 12.25v4.5" />
        </svg>
      );
    case 'flask-lab':
      return (
        <svg {...baseProps(size)}>
          <path d="M9.5 3h5" />
          <path d="M10.5 3v5.5L5.2 17.8A2 2 0 0 0 6.9 20.5h10.2a2 2 0 0 0 1.7-2.7L13.5 8.5V3" />
          <path d="M7.8 15h8.4" />
        </svg>
      );
    case 'benzene-ring':
      return (
        <svg {...baseProps(size)}>
          <polygon points="12 3 19 7 19 17 12 21 5 17 5 7" />
          <circle cx="12" cy="12" r="3.4" />
        </svg>
      );
    case 'book-quill':
      return (
        <svg {...baseProps(size)}>
          <path d="M4.5 19.5c2-4.5 5.5-9.5 13.5-14-1.5 6.5-5.5 10.5-10.5 11.5" />
          <path d="M4.5 19.5 9 15" />
          <path d="M14 19.5h5.5" />
        </svg>
      );
  }
};
