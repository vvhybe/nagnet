import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ANSWERS, answerFor } from "../../answers/answers";
import { Ask, Questions, Reply } from "../../ui/Answers";
import { App } from "../../ui/App";
import { crumbs, Facts, metaOf } from "../seo";

type Props = { params: Promise<{ question: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => ANSWERS.map((a) => ({ question: a.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = answerFor((await params).question);
  return a ? metaOf({ ...a, path: `/${a.slug}` }) : {};
}

export default async function Page({ params }: Props) {
  const a = answerFor((await params).question);
  if (!a) notFound();
  return (
    <>
      <Facts of={crumbs(a.ask, `/${a.slug}`)} />
      <App ask={<Ask a={a} />} first={a.first} answer={<Reply a={a} />} more={<Questions but={a.slug} />} />
    </>
  );
}
