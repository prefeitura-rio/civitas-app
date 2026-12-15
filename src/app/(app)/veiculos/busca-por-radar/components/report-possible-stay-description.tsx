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
        Esta função sinaliza quando um veículo possivelmente permaneceu parado
        ou estacionado em um local. Para isso, o sistema identifica detecções
        sucessivas da mesma placa, feitas pelo mesmo equipamento de leitura LPR
        (ponto de coleta), em que o intervalo entre uma detecção e a seguinte é
        inferior a 10 minutos. A indicação só é aplicada quando a duração total
        dessa sequência, contada da primeira à última leitura, é de pelo menos
        10 minutos.
      </Text>
      <Text style={styles.paragraph}>
        No relatório, essa informação aparece na coluna “Possivelmente parado
        até:”. Em cada detecção da sequência, a coluna mostra até que horas o
        veículo continuou sendo detectado no local e quantas leituras foram
        feitas nesse período, no formato “data/hora – quantidade detecções”.
      </Text>
      <Text style={styles.paragraph}>
        Exemplo: um veículo circulava pela cidade e, às 10h00, foi detectado em
        um local onde permaneceu sendo detectado sucessivamente pelo mesmo
        equipamento de leitura LPR, que neste caso estava voltado para a
        calçada, até as 11h25. Durante esse período, o equipamento registrou 230
        leituras consecutivas dessa placa em um intervalo inferior a 10 minutos
        entre si. Ao invés de exibir as 230 leituras da placa no mesmo
        equipamento, o relatório compila a quantidade de detecções da placa numa
        coluna específica adicionada ao relatório, de forma que se consiga
        entender a cronologia da permanência do veículo no local.
      </Text>
      <Text style={styles.paragraph}>
        A indicação de possivelmente parado é aplicada quando o veículo tem
        múltiplas detecções no mesmo local em um intervalo inferior a 10
        minutos. Nesses casos, aparece no relatório como (data/hora) –
        (quantidade) detecções”
      </Text>
      <Text style={styles.paragraph}>
        A indicação de possivelmente parado não é aplicada quando o veículo tem
        detecções em diferentes locais. Nesses casos, aparecem no relatório como
        — .
      </Text>
      <Text style={styles.paragraph}>
        <Text style={styles.strong}>Importante:</Text> a indicação não confirma
        que o veículo esteve parado ou estacionado. Ela representa apenas um
        indício, baseado na recorrência de leituras da mesma placa no mesmo
        local, segundo os critérios de intervalo e duração descritos acima.
      </Text>
    </View>
  )
}
