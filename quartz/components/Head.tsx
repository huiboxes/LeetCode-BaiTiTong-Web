import { i18n } from "../i18n"
import { FullSlug, getFileExtension, joinSegments, pathToRoot } from "../util/path"
import { CSSResourceToStyleElement, JSResourceToScriptElement } from "../util/resources"
import { googleFontHref, googleFontSubsetHref } from "../util/theme"
import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
import { unescapeHTML } from "../util/escape"
import type { JSX } from "preact"

export default (() => {
  const Head: QuartzComponent = ({
    cfg,
    fileData,
    externalResources,
    ctx,
  }: QuartzComponentProps) => {
    const titleSuffix = cfg.pageTitleSuffix ?? ""
    const title =
      (fileData.frontmatter?.title ?? i18n(cfg.locale).propertyDefaults.title) + titleSuffix
    const description =
      fileData.frontmatter?.socialDescription ??
      fileData.frontmatter?.description ??
      unescapeHTML(fileData.description?.trim() ?? i18n(cfg.locale).propertyDefaults.description)

    const { css, js, additionalHead } = externalResources

    const url = new URL(cfg.baseUrl?.startsWith("http") ? cfg.baseUrl : `https://${cfg.baseUrl ?? "example.com"}`)
    const path = url.pathname as FullSlug
    const baseDir = fileData.slug === "404" ? path : pathToRoot(fileData.slug!)
    const iconPath = joinSegments(baseDir, "static/icon.png")

    // Url of current page
    const socialUrl =
      fileData.slug === "404" ? url.toString() : joinSegments(url.toString(), fileData.slug!)

    const usesCustomOgImage = ctx.cfg.plugins.emitters.some((e) => e.name === "CustomOgImages")
    const ogImageDefaultPath = `${url.toString().replace(/\/$/, "")}/static/og-image.png`

    const coreStylesheet = css[0]?.content
    const coreScript = js.find(
      (r) => r.loadTime === "beforeDOMReady" && r.contentType === "external",
    )

    // === JSON-LD 结构化数据：让搜索引擎与大模型把本站理解为「可引用的结构化资源」===
    // 首页 → WebSite + Organization；题目详解页 → Article + FAQPage；专题总结页 → Article
    const siteName = cfg.pageTitle ?? "力扣百题通"
    const slug = fileData.slug ?? ""
    const isIndex = slug === "index"
    const isProblem = slug.includes("题目详解") && !slug.endsWith("题目详解/index") && slug !== "wiki/题目详解/index"
    const isTopic = slug.includes("专题总结") && !slug.endsWith("专题总结/index") && slug !== "wiki/专题总结/index"
    const isContent = !isIndex && (isProblem || isTopic || slug.startsWith("notes/"))

    const jsonLdScripts: JSX.Element[] = []


    // 1) 首页：声明这是一个 WebSite 实体 + 发布方 Organization
    if (isIndex) {
      const websiteLd = {
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: siteName,
        url: url.toString(),
        description: description,
        inLanguage: "zh-CN",
        potentialAction: {
          "@type": "SearchAction",
          target: `${url.toString()}search?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      }
      const orgLd = {
        "@context": "https://schema.org",
        "@type": "Organization",
        name: siteName,
        url: url.toString(),
        logo: ogImageDefaultPath,
        description: description,
      }
      jsonLdScripts.push(
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteLd) }} />,
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgLd) }} />,
      )
    }

    // 2) 内容页（题解 / 专题 / 笔记）：Article 结构化数据
    if (isContent) {
      const tags = (fileData.frontmatter?.tags as string[] | undefined) ?? []
      const articleLd: Record<string, unknown> = {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: title,
        description: description,
        inLanguage: "zh-CN",
        url: socialUrl,
        image: ogImageDefaultPath,
        author: { "@type": "Organization", name: siteName },
        publisher: { "@type": "Organization", name: siteName, logo: { "@type": "ImageObject", url: ogImageDefaultPath } },
      }
      if (tags.length > 0) {
        articleLd.keywords = tags.join(", ")
      }
      jsonLdScripts.push(
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleLd) }} />,
      )
    }

    // 3) 题解页：追加 FAQPage，用「题目描述 + 考点」构造问答，提升富媒体命中率与 AI 可引用性
    if (isProblem) {
      const tags = (fileData.frontmatter?.tags as string[] | undefined) ?? []
      const topic = tags.length > 0 ? tags[0] : "算法"
      const faqLd = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: title,
            acceptedAnswer: {
              "@type": "Answer",
              text: description,
            },
          },
          {
            "@type": "Question",
            name: `${title} 考查什么知识点？`,
            acceptedAnswer: {
              "@type": "Answer",
              text: `本题属于「${topic}」专题，考查相关算法思想与实现。可在站内直接写 Python 代码运行验证，详见 ${socialUrl}`,
            },
          },
        ],
      }
      jsonLdScripts.push(
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />,
      )
    }

    return (
      <head>
        <title>{title}</title>
        <meta charSet="utf-8" />
        {coreStylesheet && <link rel="preload" href={coreStylesheet} as="style" />}
        {coreScript && coreScript.contentType === "external" && (
          <link rel="preload" href={coreScript.src} as="script" />
        )}
        {cfg.theme.cdnCaching && cfg.theme.fontOrigin === "googleFonts" && (
          <>
            <link rel="preconnect" href="https://fonts.googleapis.com" />
            <link rel="preconnect" href="https://fonts.gstatic.com" />
            <link rel="stylesheet" href={googleFontHref(cfg.theme)} />
            {cfg.theme.typography.title && (
              <link rel="stylesheet" href={googleFontSubsetHref(cfg.theme, cfg.pageTitle)} />
            )}
          </>
        )}
        <link rel="preconnect" href="https://cdnjs.cloudflare.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />

        {/* canonical：消除带/不带尾斜杠、index.html 等重复 URL，避免搜索引擎判重复内容 */}
        <link rel="canonical" href={socialUrl} />
        {/* 默认允许索引与跟进链接；题解正文是站内原创内容 */}
        <meta name="robots" content="index, follow, max-image-preview:large" />

        <meta name="og:site_name" content={cfg.pageTitle}></meta>
        <meta property="og:title" content={title} />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />
        <meta property="og:description" content={description} />
        <meta property="og:image:alt" content={description} />

        {!usesCustomOgImage && (
          <>
            <meta property="og:image" content={ogImageDefaultPath} />
            <meta property="og:image:url" content={ogImageDefaultPath} />
            <meta name="twitter:image" content={ogImageDefaultPath} />
            <meta
              property="og:image:type"
              content={`image/${getFileExtension(ogImageDefaultPath) ?? "png"}`}
            />
          </>
        )}

        {cfg.baseUrl && (
          <>
            <meta property="twitter:domain" content={cfg.baseUrl}></meta>
            <meta property="og:url" content={socialUrl}></meta>
            <meta property="twitter:url" content={socialUrl}></meta>
          </>
        )}

        <link rel="icon" href={iconPath} />
        <meta name="description" content={description} />
        <meta name="generator" content="Quartz" />

        {/* JSON-LD 结构化数据：WebSite / Organization / Article / FAQPage */}
        {jsonLdScripts}

        {css.map((resource) => CSSResourceToStyleElement(resource, true))}
        {js
          .filter((resource) => resource.loadTime === "beforeDOMReady")
          .map((res) => JSResourceToScriptElement(res, true))}
        {additionalHead.map((resource) => {
          if (typeof resource === "function") {
            return resource(fileData)
          } else {
            return resource
          }
        })}
      </head>
    )
  }

  return Head
}) satisfies QuartzComponentConstructor
