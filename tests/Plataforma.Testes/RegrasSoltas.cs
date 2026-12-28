using Plataforma.Nucleo;
using Plataforma.Web.Servicos;

namespace Plataforma.Testes;

public class RegrasSoltas
{
    [Theory]
    [InlineData("Pix 111.444.777-35")] [InlineData("cpf 11144477735")] [InlineData("Pix: 11.222.333/0001-81")] [InlineData("11222333000181 no nome da Lia")]
    [InlineData("Pix (31) 98888-7777, Lia")] [InlineData("31988887777")] [InlineData("+55 31 9 8888 7777")] [InlineData("031 98888-7777")] [InlineData("(31) 3222-1100")]
    [InlineData("lia.souza@exemplo.test")] [InlineData("Chave 123e4567-e89b-12d3-a456-426614174000")] [InlineData("00020126360014BR.GOV.BCB.PIX0114")]
    [InlineData("Agência 1234, conta 56789-0")] [InlineData("Banco X ag. 0123")] [InlineData("conta corrente: 123456")]
    [InlineData("31 98888 - 7777")] [InlineData("31/98888-7777")] [InlineData("Pix 111-444-777-35")] [InlineData("111.444.777 - 35")]
    [InlineData("Pix 31 3333 4444")] [InlineData("Chave Pix da Lia e do Davi: 3133334444")] [InlineData("3133334444 é o nosso Pix")] [InlineData("zap 31 3222-1100")]
    [InlineData("conta nº 123456")] [InlineData("conta n.º 123456")] [InlineData("https://loja.com/lista e Pix 31988887777")] [InlineData("http://31988887777")]
    [InlineData("31–98888–7777")] [InlineData("31_98888_7777")] [InlineData("conta 123456 no nome da Lia")]
    [InlineData("CNPJ 11 222 333/0001-81")] [InlineData("11 222 333 0001 81")] [InlineData("conta 12.345-6")] [InlineData("Pix 31 98 888 7777")] [InlineData("31 9 88 88 77 77 é o nosso zap")]
    [InlineData("Código Pix: 31988887777")] [InlineData("Código 31988887777, que é a chave Pix")] [InlineData("código 52998224725")] [InlineData("Pedido no 12. Pix 31988887777")]
    [InlineData("Nosso pedido é simples: transfiram para 31 98888-7777")] [InlineData("Nosso pedido: mandem para 31988887777")] [InlineData("Só um pedido: avisem a Ana, 31 98888-7777")] [InlineData("Pedido (31) 98888-7777")] [InlineData("Pix para wa.me/5531988887777")] [InlineData("Tel.Ana/31 98888-7777")] [InlineData("Chamem em api.whatsapp.com/send?phone=5531988887777")] [InlineData("Façam o pedido no 31988887777")] [InlineData("Conta nº 123456")] [InlineData("Código 31 98888-7777")]
    [InlineData("Chave Pix, código 31988887777")] [InlineData("Pix: usem o código 31988887777")] [InlineData("Conta corrente 12.345-X")]
    public void Reconhece_chave_e_conta_no_texto(string texto) => Assert.True(Pix.EstaNoTexto(texto));

    [Theory]
    [InlineData("Podem levar no dia, em um envelope")] [InlineData("A lista está na loja do centro, código 1234567890")] [InlineData("Até 10/05/2027, das 16:30 às 18:00")]
    [InlineData("Rua das Flores, 1200, CEP 30130-000")] [InlineData("Sigam @nos.dois.casam")] [InlineData("Qualquer valor de R$ 50 a R$ 1.500,00 ajuda")]
    [InlineData("Lista número 000.111.222-33")] [InlineData("A lua de mel é por conta de vocês, 2 pessoas em 2027")] [InlineData("Combinem com a madrinha")]
    [InlineData("A agência 360 Viagens cuida da lua de mel")] [InlineData("Pedido 21 3456-7890 na loja")] [InlineData("https://loja.com/lista/11912345678")]
    [InlineData("Vejam http://loja.com.br/p?id=31988887777 e escolham")] [InlineData("Código 1234567890, dúvida no zap")]
    [InlineData("www.loja.com.br/lista/31988887777")] [InlineData("Lista em loja.com.br/l/31988887777")] [InlineData("Código da lista de casamento: 11987654321")] [InlineData("Pedido nº 11987654321")] [InlineData("Pedido n.º 11987654321")] [InlineData("Pedido Nº11987654321")] [InlineData("Código da lista de presentes na Loja Azul: 11987654321")]
    [InlineData("Retirem a chave do chalé: 18/9/2027 - 20/09")]
    [InlineData("Conta: 2.500 convidados")] [InlineData("Pix até 10/09/2027, às 16:30")]
    [InlineData("Agência 2027 de turismo")] [InlineData("Conta: 2500 convidados")] [InlineData("Por conta 1500 pessoas vieram")] [InlineData("Fone de ouvido, pedido 21 3456-7890")]
    public void Texto_comum_nao_e_confundido_com_chave(string texto) => Assert.False(Pix.EstaNoTexto(texto));

    [Theory]
    [InlineData("2027-05", "2027-03-10", "2027-09-20", "2027-05-06")]   // caso comum: dia 6
    [InlineData("2027-05", "2027-03-10", "2027-05-03", "2027-05-02")]   // festa no começo do mês: na véspera
    [InlineData("2027-05", "2027-05-06", "2027-05-20", "2027-05-07")]   // o dia 6 já passou: amanhã
    [InlineData("2027-05", "2027-05-19", "2027-05-20", "2027-05-19")]   // na véspera da festa só sobra hoje
    [InlineData("2027-05", "2027-04-30", "2027-05-01", "2027-04-30")]
    [InlineData("2027-05", "2027-05-20", "2027-05-20", null)]
    [InlineData("2027-05", "2027-05-25", "2027-05-20", null)]
    public void O_lembrete_cai_sempre_antes_da_festa(string mes, string hoje, string festa, string? dia) =>
        Assert.Equal(dia, Lembrete.Dia(DateOnly.Parse(mes + "-01"), DateOnly.Parse(hoje), DateOnly.Parse(festa))?.ToString("yyyy-MM-dd"));
}
