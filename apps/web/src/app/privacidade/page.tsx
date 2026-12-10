import type { Metadata } from "next";

import { CTAFooter } from "@/app/(marketing)/cta-footer";
import { TrilhasHeader } from "@/app/trilhas/components/trilhas-header";
import { TrackingOptOut } from "./tracking-opt-out";

export const metadata: Metadata = {
  title: "Privacidade - Acervo Inteligente - Pipoca Ágil",
  description: "Quais dados o Acervo Inteligente da Pipoca Ágil coleta e por quê.",
};

const sectionTitle = "text-lg font-bold text-[#FBBF24] sm:text-xl";
const list = "flex list-disc flex-col gap-2 pl-5";

export default function PrivacidadePage() {
  return (
    <>
      <TrilhasHeader />
      <main className="flex min-h-screen flex-col items-center bg-[#0F172A] px-4 pt-8 pb-16 font-sans text-[#F1F5F9] sm:px-6 lg:pt-16">
        <article className="flex w-full max-w-3xl flex-col gap-8 text-sm leading-relaxed sm:text-base">
          <header className="flex flex-col gap-3">
            <h1 className="text-2xl font-bold sm:text-3xl">Privacidade</h1>
            <p>
              O Acervo Inteligente é um projeto voluntário da Pipoca Ágil, em fase de testes. Para
              saber se ele ajuda quem estuda agilidade, registramos de forma anônima como o site é
              usado. Esta página explica o que é registrado, para quê e como você pode ficar de
              fora.
            </p>
          </header>

          <section className="flex flex-col gap-3">
            <h2 className={sectionTitle}>O que registramos</h2>
            <ul className={list}>
              <li>
                <strong>Um código aleatório</strong> guardado no seu navegador, para sabermos que
                várias visitas vieram do mesmo navegador. Ele não contém seu nome, e-mail nem
                qualquer dado que identifique você.
              </li>
              <li>
                <strong>Como você usa o site:</strong> as páginas visitadas, os botões clicados, o
                início, a pausa e o fim dos vídeos, a data e a hora, e o site de onde você veio
                (quando o navegador informa).
              </li>
              <li>
                <strong>Suas respostas ao formulário de avaliação</strong>, se você responder: nota
                e textos que você escrever. Por favor, não escreva dados pessoais (nome, e-mail,
                telefone) nesses campos.
              </li>
            </ul>
            <p>Não pedimos cadastro, não usamos esses dados para publicidade e não os vendemos.</p>
          </section>

          <section className="flex flex-col gap-3">
            <h2 className={sectionTitle}>Para que usamos</h2>
            <p>
              Só para entender se o site funciona para quem estuda: quais trilhas e vídeos são
              vistos, onde as pessoas param e o que elas acham do conteúdo. Com isso decidimos o que
              melhorar.
            </p>
          </section>

          <section className="flex flex-col gap-3">
            <h2 className={sectionTitle}>Onde os dados ficam</h2>
            <p>
              O site e os dados ficam em serviços de nuvem usados pelo projeto: a Vercel
              (hospedagem) e o Neon (banco de dados). Os servidores desses serviços podem ficar fora
              do Brasil. Só a equipe do projeto tem acesso aos dados. Como em qualquer site, esses
              serviços recebem o endereço IP de quem acessa para entregar as páginas; nós não
              guardamos esse endereço junto com os dados acima.
            </p>
          </section>

          <section className="flex flex-col gap-3">
            <h2 className={sectionTitle}>Vídeos do YouTube</h2>
            <p>
              Os vídeos das trilhas são exibidos pelo YouTube. Ao assistir, o YouTube (Google) pode
              registrar dados conforme a{" "}
              <a
                href="https://policies.google.com/privacy?hl=pt-BR"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[#FBBF24] underline"
              >
                política de privacidade do Google
              </a>
              .
            </p>
          </section>

          <section className="flex flex-col gap-3">
            <h2 className={sectionTitle}>Como ficar de fora</h2>
            <p>
              Você pode pedir que este navegador não seja contado. Se limpar os dados de navegação
              do site, o código aleatório também é apagado.
            </p>
            <TrackingOptOut />
          </section>

          <section className="flex flex-col gap-3">
            <h2 className={sectionTitle}>Fale com a gente</h2>
            <p>
              Dúvidas ou pedidos sobre seus dados: fale com a Pipoca Ágil pelo{" "}
              <a
                href="https://www.instagram.com/pipocaagil/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[#FBBF24] underline"
              >
                Instagram
              </a>{" "}
              ou pelo{" "}
              <a
                href="https://www.linkedin.com/company/pipoca-%C3%A1gil/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[#FBBF24] underline"
              >
                LinkedIn
              </a>
              .
            </p>
          </section>
        </article>
      </main>
      <CTAFooter />
    </>
  );
}
