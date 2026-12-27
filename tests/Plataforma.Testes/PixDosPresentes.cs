using Plataforma.Nucleo;

namespace Plataforma.Testes;

public class PixDosPresentes
{
    /// <summary>O exemplo do manual do BR Code, publicado pelo Banco Central.</summary>
    [Fact]
    public void Confere_com_o_exemplo_do_Banco_Central() => Assert.Equal(
        "00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D",
        Pix.CopiaECola("123e4567-e12b-12d1-a456-426655440000", "Fulano de Tal", null, "***"));

    [Theory]
    [InlineData(TipoDeChave.Email, " Lia@Exemplo.com ", "lia@exemplo.com")]
    [InlineData(TipoDeChave.Email, "lia@exemplo", null)]
    [InlineData(TipoDeChave.Celular, "(31) 98888-7777", "+5531988887777")]
    [InlineData(TipoDeChave.Celular, "+55 31 98888-7777", "+5531988887777")]
    [InlineData(TipoDeChave.Celular, "3188887777", null)]
    [InlineData(TipoDeChave.Cpf, "529.982.247-25", "52998224725")]
    [InlineData(TipoDeChave.Cpf, "529.982.247-24", null)]
    [InlineData(TipoDeChave.Cpf, "111.111.111-11", null)]
    [InlineData(TipoDeChave.Cnpj, "11.222.333/0001-81", "11222333000181")]
    [InlineData(TipoDeChave.Cnpj, "12.ABC.345/01DE-35", "12ABC34501DE35")]
    [InlineData(TipoDeChave.Cnpj, "11.222.333/0001-80", null)]
    [InlineData(TipoDeChave.Aleatoria, "123E4567-E12B-12D1-A456-426655440000", "123e4567-e12b-12d1-a456-426655440000")]
    [InlineData(TipoDeChave.Aleatoria, "123e4567", null)]
    public void Le_a_chave(TipoDeChave tipo, string texto, string? chave) => Assert.Equal(chave, Pix.Chave(tipo, texto));

    [Fact]
    public void Nome_comprido_e_com_acento_cabe_no_codigo() =>
        Assert.Contains("5925Maria Conceicao de Albuqu60", Pix.CopiaECola("a@b.co", "Maria Conceição de Albuquerque Júnior", 10m, "A"));
}
