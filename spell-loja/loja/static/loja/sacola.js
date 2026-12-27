"use strict";
// Sacola de compras. Fica salva só no navegador da pessoa: o site não guarda
// nenhum dado de cliente, então não há o que roubar.
{
  const CHAVE = "spell-sacola";
  const MAXIMO = 10;
  const catalogo = JSON.parse(document.getElementById("catalogo").textContent);
  const janela = document.getElementById("sacola");
  const achar = (seletor) => janela.querySelector(seletor);
  const { whatsapp, instagram } = janela.dataset;
  const reais = (valor) => valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  const ler = () => {
    try {
      const salvos = JSON.parse(localStorage.getItem(CHAVE)) || [];
      // Remove o que saiu do ar ou ficou sem estoque desde a última visita.
      return salvos.filter((item) =>
        catalogo[item.id]?.tamanhos.includes(item.tamanho) && item.qtd >= 1 && item.qtd <= MAXIMO);
    } catch {
      return [];
    }
  };

  let itens = ler();

  const criar = (tag, propriedades = {}, ...filhos) => {
    const elemento = Object.assign(document.createElement(tag), propriedades);
    elemento.append(...filhos);
    return elemento;
  };

  const mudar = (item, diferenca) => {
    item.qtd = Math.min(item.qtd + diferenca, MAXIMO);
    itens = itens.filter((i) => i.qtd > 0);
    atualizar();
  };

  const textoDoTotal = () => {
    const precos = itens.map((i) => catalogo[i.id].preco);
    if (precos.includes(null)) return "A combinar";
    return reais(itens.reduce((soma, i) => soma + catalogo[i.id].preco * i.qtd, 0));
  };

  const linha = (item) => {
    const peca = catalogo[item.id];
    const titulo = `${peca.nome}, tamanho ${item.tamanho}`;
    const botao = (texto, rotulo, diferenca) => {
      const b = criar("button", { type: "button", textContent: texto, ariaLabel: `${rotulo}: ${titulo}` });
      b.addEventListener("click", () => mudar(item, diferenca));
      return b;
    };
    return criar("li", {},
      peca.foto ? criar("img", { src: peca.foto, alt: "" }) : criar("span"),
      criar("a", { href: peca.link, textContent: titulo }),
      criar("span", { textContent: peca.preco === null ? "Sob consulta" : reais(peca.preco) }),
      criar("div", { className: "quantidade" },
        botao("−", "Tirar uma", -1), criar("span", { textContent: item.qtd }), botao("+", "Mais uma", 1)));
  };

  const atualizar = () => {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(itens));
    } catch { /* navegador sem armazenamento: a sacola dura só nesta página */ }
    document.querySelector("[data-contador]").textContent = itens.reduce((n, i) => n + i.qtd, 0);
    achar("[data-itens]").replaceChildren(...itens.map(linha));
    achar("[data-vazia]").hidden = itens.length > 0;
    achar("[data-fim]").hidden = itens.length === 0;
    achar("[data-total]").textContent = textoDoTotal();
    achar("[data-nota]").textContent = whatsapp ? "" : "Vamos copiar o pedido. Depois é só colar na conversa.";
  };

  const mensagem = () => [
    "Oi! Quero fazer este pedido:",
    ...itens.map((i) => `• ${i.qtd}x ${catalogo[i.id].nome}, tamanho ${i.tamanho}`),
    `Total: ${textoDoTotal()}`,
  ].join("\n");

  const abrir = (endereco) => window.open(endereco, "_blank", "noopener,noreferrer");

  achar("[data-finalizar]").textContent = whatsapp ? "Pedir pelo WhatsApp" : "Copiar pedido e abrir o Instagram";
  achar("[data-finalizar]").addEventListener("click", async () => {
    if (whatsapp) {
      abrir(`https://wa.me/${whatsapp}?text=${encodeURIComponent(mensagem())}`);
      return;
    }
    try {
      await navigator.clipboard.writeText(mensagem());
      achar("[data-nota]").textContent = "Pedido copiado! Cole na conversa do Instagram.";
      abrir(`https://ig.me/m/${instagram}`);
    } catch {
      achar("[data-nota]").textContent = `Não deu para copiar. Mande esta mensagem para @${instagram}: ${mensagem()}`;
    }
  });

  document.querySelector("[data-abrir-sacola]").addEventListener("click", () => janela.showModal());
  achar("[data-fechar-sacola]").addEventListener("click", () => janela.close());
  janela.addEventListener("click", (evento) => {
    if (evento.target !== janela) return;
    // Clique fora da gaveta fecha; clique no espaço vazio de dentro, não.
    if (evento.clientX < janela.getBoundingClientRect().left) janela.close();
  });

  document.querySelector("[data-comprar]")?.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const id = evento.target.dataset.comprar;
    const tamanho = new FormData(evento.target).get("tamanho");
    const existente = itens.find((i) => i.id === id && i.tamanho === tamanho);
    if (existente) mudar(existente, 1);
    else {
      itens.push({ id, tamanho, qtd: 1 });
      atualizar();
    }
    janela.showModal();
  });

  atualizar();
}
