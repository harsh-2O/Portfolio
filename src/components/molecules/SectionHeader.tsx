import styled from '@emotion/styled';
import { headingSection } from '../../styles/layout';
import { media } from '../../styles/mixins';

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  /** Id placed on the heading so the parent section can use `aria-labelledby`. */
  titleId?: string;
  children?: React.ReactNode;
}

const Wrapper = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 1.5rem 3rem;
  margin-bottom: var(--section-header-space);
`;

const Title = styled.h2`
  ${headingSection};
  margin-left: -0.04em;
`;

const Subtitle = styled.p`
  max-width: 52ch;
  margin-top: 1rem;
  font-size: var(--text-body);
  line-height: 1.55;
  color: var(--text-muted);
  text-wrap: pretty;
`;

const Slot = styled.div`
  min-width: 0;

  ${media.md} {
    width: 100%;
  }
`;

export default function SectionHeader({ title, subtitle, titleId, children }: SectionHeaderProps) {
  return (
    <Wrapper>
      <div>
        <Title id={titleId}>{title}</Title>
        {subtitle && <Subtitle>{subtitle}</Subtitle>}
      </div>
      {children && <Slot>{children}</Slot>}
    </Wrapper>
  );
}
