# Claude skills — kaynaklar

Bu klasördeki skill'ler üçüncü taraf GitHub repolarından kopyalandı (2026-12-02). Uygulama koduna dahil değildir; `.vercelignore` ile deploy'a girmez.
Her biri kurulmadan önce okundu: şüpheli komut, gizli veri çıkarma veya prompt injection bulunmadı.

| Skill | Kaynak repo | Commit | Lisans |
|---|---|---|---|
| caveman | JuliusBrussee/caveman | 41d4d9a | Apache-2.0 / MIT |
| grill-me, grilling | mattpocock/skills | fe3b143 | MIT |
| agent-browser | vercel-labs/agent-browser | 1db5fe0 | Apache-2.0 |
| find-skills | vercel-labs/skills | e097e34 | MIT (yerel değişiklik: `-g -y` kaldırıldı, kurulum öncesi inceleme + onay) |
| antislop, antislop-ui | miqdadbadjuber/anti-slop | 6437589 | MIT |
| canvas-design | anthropics/skills | 6e83444 | Apache-2.0 |
| seo-audit, ai-seo | coreyhaines31/marketingskills | 68882ca | MIT |
| framer-motion | Mindrally/skills | 7682ca7 | Apache-2.0 |

Plugin olarak (`.claude/settings.json` → `enabledPlugins`, Anthropic'in resmi `claude-plugins-official` marketplace'i):
superpowers (obra/superpowers @ 22f0b46), claude-code-setup, claude-security.

Güncellemek için: kaynak repodan ilgili klasörü yeniden kopyala ve bu tabloyu güncelle.
