import { Link } from "wouter";
import { FileCode2, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";

const templates = [
  {
    title: "UGC Sales Script",
    description: "Template untuk CTA hard-sell dengan durasi < 30 detik.",
  },
  {
    title: "Soft Branding Story",
    description: "Storytelling ringan untuk awareness campaign sosial media.",
  },
  {
    title: "Host Replacement Prompt",
    description: "Prompt set untuk replace host dari footage existing.",
  },
];

export function LibraryPage() {
  return (
    <section className="space-y-6">
      <div>
        <h2 className="font-heading text-3xl">Prompt Library</h2>
        <p className="mt-1 text-sm text-muted-foreground">Contoh screen tambahan untuk routing Wouter.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {templates.map((template, index) => (
          <motion.div
            key={template.title}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: index * 0.06 }}
          >
            <Card className="h-full">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileCode2 className="size-5 text-primary" />
                  {template.title}
                </CardTitle>
                <CardDescription>{template.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="secondary" size="sm" className="gap-2">
                  <Sparkles className="size-4" />
                  Use Template
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <Button asChild variant="outline">
        <Link href="/">Back to dashboard</Link>
      </Button>
    </section>
  );
}
