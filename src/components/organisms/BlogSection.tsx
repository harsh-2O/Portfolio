import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import styled from '@emotion/styled';
import SectionHeader from '../molecules/SectionHeader';
import BlogRow from '../molecules/BlogRow';
import { blogPosts } from '../../data/blog';
import { on } from '../../lib/events';
import { lockScroll, unlockScroll } from '../../lib/scroll';
import { sectionCentered } from '../../styles/layout';
import type { BlogPost } from '../../types';

const BlogModal = lazy(() => import('./BlogModal'));

const Section = styled.section`
  ${sectionCentered};
  gap: 0;
`;

const List = styled.ul`
  list-style: none;
`;

export default function BlogSection() {
  const [selected, setSelected] = useState<BlogPost | null>(null);

  const open = useCallback((post: BlogPost) => {
    setSelected(post);
    lockScroll();
  }, []);

  const close = useCallback(() => {
    setSelected(null);
    unlockScroll();
  }, []);

  // Command palette → open a post, even if this section mounted after the request.
  useEffect(
    () =>
      on('open-blog', ({ id }) => {
        const post = blogPosts.find((p) => p.id === id);
        if (post) open(post);
      }),
    [open],
  );

  return (
    <>
      <Section
        aria-labelledby="blog-title"
      >
        <SectionHeader
          title="Writing"
          titleId="blog-title"
          subtitle="What I am learning about how AI models work, with the numbers worked out and the code to run."
        />

        <List>
          {blogPosts.map((post) => (
            <BlogRow key={post.id} post={post} onOpen={open} />
          ))}
        </List>
      </Section>

      <Suspense fallback={null}>
        <BlogModal post={selected} onClose={close} />
      </Suspense>
    </>
  );
}
