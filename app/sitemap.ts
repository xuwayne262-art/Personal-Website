import type { MetadataRoute } from "next";
import { site } from "@/config/site";
export default function sitemap(): MetadataRoute.Sitemap { return ["", "/work", "/ipad/safari", "/ipad/about", "/ipad/notes", "/ipad/stocks", "/ipad/news", "/ipad/files", "/ipad/photos"].map((p) => ({ url: site.url + p })); }
