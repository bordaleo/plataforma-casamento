// Pequenos confortos. Tudo funciona sem este arquivo.
for (const campo of document.querySelectorAll("[data-copiar]")) {
  const botao = document.createElement("button");
  botao.type = "button"; botao.className = "botao secundario pequeno"; botao.textContent = "Copiar link";
  botao.onclick = async () => {
    try { await navigator.clipboard.writeText(campo.value); botao.textContent = "Copiado"; }
    catch { campo.select(); }
  };
  campo.after(botao);
}
