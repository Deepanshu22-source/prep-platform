import { MetadataRoute } from 'next';
import { prisma } from '@/lib/prisma';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://prepplatform.in').replace(/\/+$/, '');

  // 1. Static Core Routes
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${baseUrl}/updates`,
      lastModified: new Date(),
      changeFrequency: 'hourly',
      priority: 1.0,
    },
    {
      url: `${baseUrl}/library`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/login`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${baseUrl}/pricing`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.7,
    },
  ];

  // 2. Dynamic Exam Landing Pages & Programmatic SEO Sub-Tabs from DB
  let examRoutes: MetadataRoute.Sitemap = [];
  const SEO_SUBTABS = [
    "syllabus",
    "exam-pattern",
    "previous-year-papers",
    "cut-off",
    "admit-card",
    "eligibility",
    "salary",
    "selection-process"
  ];

  try {
    const exams = await prisma.seoLandingPage.findMany({
      select: {
        slug: true,
        updatedAt: true,
      },
    });

    examRoutes = exams.flatMap((exam) => {
      const items: MetadataRoute.Sitemap = [
        {
          url: `${baseUrl}/exams/${exam.slug}`,
          lastModified: exam.updatedAt,
          changeFrequency: 'daily',
          priority: 0.9,
        }
      ];

      for (const tab of SEO_SUBTABS) {
        items.push({
          url: `${baseUrl}/exams/${exam.slug}/${tab}`,
          lastModified: exam.updatedAt,
          changeFrequency: 'daily',
          priority: 0.8,
        });
      }

      return items;
    });
  } catch (error) {
    console.error('Failed to generate dynamic sitemap exam routes:', error);
  }

  // 3. Dynamic Published Notice Routes from DB
  let noticeRoutes: MetadataRoute.Sitemap = [];
  try {
    const notices = await prisma.examUpdate.findMany({
      where: { status: 'PUBLISHED' },
      select: {
        id: true,
        updatedAt: true,
        updateType: true,
      },
      take: 100,
    });

    noticeRoutes = notices.flatMap((notice) => {
      const items: MetadataRoute.Sitemap = [
        {
          url: `${baseUrl}/updates/${notice.id}`,
          lastModified: notice.updatedAt,
          changeFrequency: 'hourly',
          priority: 0.9,
        },
      ];
      if (notice.updateType === 'RESULT') {
        items.push({
          url: `${baseUrl}/updates/${notice.id}/check`,
          lastModified: notice.updatedAt,
          changeFrequency: 'daily',
          priority: 0.8,
        });
      }
      return items;
    });
  } catch (error) {
    console.error('Failed to generate dynamic sitemap notice routes:', error);
  }

  return [...staticRoutes, ...examRoutes, ...noticeRoutes];
}
