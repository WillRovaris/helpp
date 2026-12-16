package expo.modules.leitornotificacoes

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * Movimentações lidas das notificações dos bancos, guardadas no celular até a pessoa conferir no Helpp.
 * Fica só no aparelho (SharedPreferences); o app lê, a pessoa confirma ou descarta, e o item sai daqui.
 */
object Fila {
  private const val ARQUIVO = "helpp_detectados"
  private const val CHAVE = "itens"
  private const val MAXIMO = 200

  /** Pedaços do nome dos apps de banco/carteira. Só notificações desses apps são lidas. */
  private val BANCOS = listOf(
    "nu.production", "nubank", "c6bank", "digio", "br.com.bb", "bb.android", "caixa", "bradesco",
    "itau", "santander", "intermedium", "bancointer", "picpay", "mercadopago", "br.com.neon", "sicoob",
    "sicredi", "pagbank", "pagseguro", "bancooriginal", "banrisul", "willbank"
  )

  fun ehBanco(pacote: String): Boolean {
    val p = pacote.lowercase()
    return BANCOS.any { p.contains(it) }
  }

  @Synchronized
  fun ler(contexto: Context): String =
    contexto.getSharedPreferences(ARQUIVO, Context.MODE_PRIVATE).getString(CHAVE, "[]") ?: "[]"

  /** Guarda a notificação. Devolve false se for repetida (o banco às vezes atualiza a mesma notificação). */
  @Synchronized
  fun adicionar(contexto: Context, pacote: String, titulo: String, texto: String, quando: Long): Boolean {
    val prefs = contexto.getSharedPreferences(ARQUIVO, Context.MODE_PRIVATE)
    val lista = JSONArray(prefs.getString(CHAVE, "[]") ?: "[]")
    val assinatura = "$pacote|$titulo|$texto"
    for (i in 0 until lista.length()) {
      val o = lista.getJSONObject(i)
      if (o.optString("assinatura") == assinatura && Math.abs(o.optLong("quando") - quando) < 10 * 60 * 1000) return false
    }
    val novo = JSONObject()
    novo.put("id", "$pacote-$quando-${assinatura.hashCode()}")
    novo.put("app", pacote)
    novo.put("titulo", titulo)
    novo.put("texto", texto)
    novo.put("quando", quando)
    novo.put("assinatura", assinatura)
    lista.put(novo)
    // Guarda só as mais recentes.
    val inicio = if (lista.length() > MAXIMO) lista.length() - MAXIMO else 0
    val resultado = JSONArray()
    for (i in inicio until lista.length()) resultado.put(lista.get(i))
    prefs.edit().putString(CHAVE, resultado.toString()).apply()
    return true
  }

  @Synchronized
  fun remover(contexto: Context, ids: List<String>) {
    val prefs = contexto.getSharedPreferences(ARQUIVO, Context.MODE_PRIVATE)
    val lista = JSONArray(prefs.getString(CHAVE, "[]") ?: "[]")
    val resultado = JSONArray()
    for (i in 0 until lista.length()) {
      val o = lista.getJSONObject(i)
      if (!ids.contains(o.optString("id"))) resultado.put(o)
    }
    prefs.edit().putString(CHAVE, resultado.toString()).apply()
  }
}
