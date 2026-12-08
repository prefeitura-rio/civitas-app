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
        Esta função tem por objetivo sinalizar quando um veículo possivelmente
        está parado ou estacionado em um local. Para apontar isso, o sistema
        identifica detecções consecutivas da mesma placa realizadas no mesmo
        equipamento LPR, com intervalo inferior a 10 minutos entre uma detecção
        e a seguinte.
      </Text>
      <Text style={styles.paragraph}>
        No relatório, a informação aparece na coluna como{' '}
        <Text style={styles.strong}>
          “Possivelmente parado até: (data/hora) – (quantidade) detecções”
        </Text>
        , indicando o horário da última leitura da sequência e o total de
        registros realizados no intervalo.
      </Text>
      <Text style={styles.paragraph}>
        Exemplo: um veículo circulava pela cidade e, às 10h00, foi detectado em
        um local onde permaneceu sendo detectado sucessivamente pelo mesmo
        equipamento de leitura LPR, que neste caso estava voltado para a
        calçada, até as 11h25. Durante esse período, o equipamento registrou 230
        leituras consecutivas dessa placa em um intervalo inferior a 10 minutos
        entre si Ao invés de exibir as 230 leituras da placa no mesmo
        equipamento, o relatório compila a quantidade de detecções da placa numa
        coluna específica adicionada ao relatório, de forma que se consiga
        entender a cronologia da permanência do veículo no local.
      </Text>
      <Text style={styles.paragraph}>
        <Text style={styles.strong}>Importante:</Text> a indicação não confirma
        que o veículo esteve parado ou estacionado. Ela representa um indício
        baseado na recorrência de leituras da mesma placa em um mesmo ponto, com
        intervalos inferiores a 10 minutos entre as detecções
      </Text>
    </View>
  )
}
