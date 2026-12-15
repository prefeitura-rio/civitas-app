import { StyleSheet, Text, View } from '@react-pdf/renderer'

const styles = StyleSheet.create({
  container: {
    marginTop: 14,
    marginBottom: 14,
    fontSize: 11,
  },
  strong: {
    fontWeight: 600,
  },
  paragraph: {
    marginTop: 6,
    textAlign: 'justify',
    lineHeight: 1.2,
  },
})

export function ReportPossibleStayDescription() {
  return (
    <View style={styles.container}>
      <Text style={styles.strong}>Veículo Possivelmente Parado:</Text>
      <Text style={styles.paragraph}>
        A indicação “Possivelmente parado” identifica sequências de detecções da
        mesma placa no mesmo ponto de coleta, com intervalos inferiores a 10
        minutos entre detecções sucessivas e duração total de pelo menos 10
        minutos, contada da primeira à última leitura. Detecções em pontos de
        coleta diferentes não são agrupadas como uma única permanência, mesmo
        que os pontos estejam próximos, para preservar o registro de pequenas
        movimentações.
      </Text>
      <Text style={styles.paragraph}>
        Quando a duração total da sequência é inferior a 10 minutos, não há
        indicação de possível permanência. A primeira detecção é apresentada e
        as seguintes são exibidas quando o intervalo em relação à detecção
        imediatamente anterior é de pelo menos 1 minuto. Assim, pausas breves,
        como 3 minutos em um sinal ou 7 minutos aguardando um passageiro, não
        recebem a indicação de “Possivelmente parado”.
      </Text>
      <Text style={styles.paragraph}>
        Nas sequências que atendem aos critérios de possível permanência, o
        relatório apresenta apenas os horários da primeira e da última detecções
        e a quantidade total de leituras no período. A coluna “Data e Hora”
        mantém o horário da primeira leitura. A coluna{' '}
        <Text style={styles.strong}>“Possivelmente parado até”</Text> informa o
        horário da última leitura e o número total de detecções, incluindo as
        intermediárias, que não aparecem como linhas individuais.
      </Text>
      <Text style={styles.paragraph}>
        Exemplo: uma placa foi registrada no mesmo ponto de coleta às 10h00 e
        continuou sendo detectada até as 11h25, totalizando 230 leituras, todas
        com intervalo inferior a 10 minutos entre leituras sucessivas. O
        relatório apresenta uma linha com o horário inicial de 10h00 e a
        indicação “Possivelmente parado até: 11h25 – 230 detecções”. As 228
        leituras intermediárias estão incluídas no total.
      </Text>
      <Text style={styles.paragraph}>
        <Text style={styles.strong}>Importante:</Text> a indicação não confirma
        que o veículo esteve parado ou estacionado. Ela representa um indício
        baseado na recorrência de leituras da mesma placa no mesmo ponto de
        coleta, segundo os critérios de intervalo e duração total descritos
        acima.
      </Text>
    </View>
  )
}
