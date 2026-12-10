import { describe, expect, it } from "vitest";
import { formatTrailName } from "./trail-name";

describe("formatTrailName", () => {
  it("tira o prefixo e põe as iniciais em maiúscula", () => {
    expect(formatTrailName("TRILHA PRODUCT OWNER")).toBe("Product Owner");
    expect(formatTrailName("TRILHA AGILIDADE GERAL")).toBe("Agilidade Geral");
  });

  it("deixa preposições em minúsculas e mantém siglas", () => {
    expect(formatTrailName("TRILHA GESTÃO DE PROJETOS COM IA")).toBe("Gestão de Projetos com IA");
    expect(formatTrailName("Trilha introdução da agilidade para PO")).toBe(
      "Introdução da Agilidade para PO",
    );
  });

  it("tira o prefixo sem diferenciar maiúsculas e minúsculas", () => {
    expect(formatTrailName("trilha scrum")).toBe("Scrum");
    expect(formatTrailName("Trilha: Kanban")).toBe("Kanban");
  });

  it("não tira 'trilha' do meio do nome nem de uma palavra maior", () => {
    expect(formatTrailName("MINHA TRILHA")).toBe("Minha Trilha");
    expect(formatTrailName("TRILHAS ÁGEIS")).toBe("Trilhas Ágeis");
  });

  it("põe a primeira palavra com maiúscula mesmo se for preposição", () => {
    expect(formatTrailName("TRILHA DE PRODUTO")).toBe("De Produto");
    expect(formatTrailName("e mais")).toBe("E Mais");
  });

  it("não deixa o nome vazio", () => {
    expect(formatTrailName("TRILHA")).toBe("TRILHA");
    expect(formatTrailName("  product   owner ")).toBe("Product Owner");
  });
});
